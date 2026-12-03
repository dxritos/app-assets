' Lê o catálogo guardado (cachefs) de cada seção, sem baixar nada novo:
'  1) títulos de favoritos/continuar/recentes de outras listas -> compacto desta lista (ou "" se não tem)
'  2) fileiras "Adicionados recentemente" e "Mais bem avaliados" (data/nota do servidor; senão listas do TMDB)
sub init()
    m.top.functionName = "ExecHome"
end sub

sub ExecHome()
    m.c = m.top.creds
    m.SEP = Chr(1)
    if m.c = invalid or m.c.dns = invalid or S(m.c.mode) <> "xtream"
        m.top.done = true
        return
    end if
    cur = ListId()
    ' ---- o que procurar ----
    want = {}
    for each kind in ["live", "vod", "series"]
        for each name in ["fav_", "cw_"]
            for each e in LoadGList(name + kind)
                if e[0] <> cur then want[kind + "|" + NormT(TitleOf(e[1]))] = true
            end for
        end for
    end for
    for each r in LoadRecent()
        if r.l <> invalid and S(r.l) <> cur then want[S(r.k) + "|" + NormT(S(r.t))] = true
    end for
    resPath = "tmp:/res_" + cur + ".json"
    res = ParseJson(ReadAsciiFile(resPath))
    if type(res) <> "roAssociativeArray" then res = {}

    pools = {}
    hid = {}
    for each kind in ["live", "vod", "series"]
        m.kind = kind
        hidden = HiddenCatIds(kind)
        hid[kind] = hidden
        needRes = false
        for each k in want
            if Left(k, Len(kind) + 1) = kind + "|" then needRes = true
        end for
        if kind <> "live" or needRes
            list = LoadAllCache()
            if list <> invalid
                found = {}
                if needRes
                    for each it in list
                        n = kind + "|" + NormT(TitleOf(it))
                        if want[n] = true and found[n] = invalid
                            f = it.Split(m.SEP)
                            if not (f.Count() > 6 and hidden[f[6]] = true) then found[n] = it
                        end if
                    end for
                    for each k in want
                        if Left(k, Len(kind) + 1) = kind + "|"
                            if found[k] <> invalid then res[k] = found[k] else res[k] = ""
                        end if
                    end for
                end if
                if kind <> "live" then pools[kind] = { list: list, hidden: hidden }
            end if
        end if
    end for
    WriteFresh(resPath, FormatJson(res))
    ' categorias escondidas (adulto / bloqueadas): a Home tira esses itens do histórico
    WriteFresh("tmp:/hid_" + cur + ".json", FormatJson(hid))

    ' ---- sugestões ----
    rows = BuildRows(pools)
    if rows <> invalid then WriteFresh("tmp:/home_" + cur + ".json", FormatJson(rows))
    m.top.result = { id: cur, res: res, hid: hid, rows: rows }
    m.top.done = true
end sub

' Categorias adultas (sempre fora das sugestões/histórico) e bloqueadas no painel
function HiddenCatIds(kind as String) as Object
    out = {}
    j = HttpJsonC(XtBase() + "&action=get_" + kind + "_categories")
    if type(j) = "roArray"
        for each c in j
            if IsAdultName(S(c.category_name)) then out[S(c.category_id)] = true
        end for
    end if
    if kind = "live"
        for each k in BlockedCats()
            out[k] = true
        end for
    end if
    return out
end function

function BuildRows(pools as Object) as Dynamic
    if pools.Count() = 0 then return invalid
    added = [] : rated = []
    for each kind in ["vod", "series"]
        p = pools[kind]
        if p <> invalid
            for each it in p.list
                f = it.Split(m.SEP)
                if f.Count() > 8 and f[1] <> "" and not (p.hidden[f[6]] = true) and not IsAdultName(f[0])
                    a = f[7].ToInt()
                    if a > 0 then added.Push({ k: -a, v: it })
                    r = Val(f[8])
                    if r >= 7 and r <= 10 then rated.Push({ k: -Int(r * 100), v: it })
                end if
            end for
        end if
    end for
    added.SortBy("k")
    rated.SortBy("k")
    novos = TopN(added, 20)
    melhores = TopN(rated, 20)
    if novos.Count() < 5 or melhores.Count() < 5
        idx = invalid
        if novos.Count() < 5
            idx = TitleIndex(pools)
            novos = FromTmdb(idx, ["novos_movie", "novos_tv"])
        end if
        if melhores.Count() < 5
            if idx = invalid then idx = TitleIndex(pools)
            melhores = FromTmdb(idx, ["top_movie", "top_tv"])
        end if
    end if
    return { novos: novos, melhores: melhores, at: CreateObject("roDateTime").AsSeconds() }
end function

function TopN(arr as Object, n as Integer) as Object
    out = []
    seen = {}
    for each e in arr
        t = LCase(TitleOf(e.v))
        if seen[t] <> true
            seen[t] = true
            out.Push(e.v)
            if out.Count() >= n then exit for
        end if
    end for
    return out
end function

' nome normalizado -> item (só itens com capa, fora das categorias escondidas)
function TitleIndex(pools as Object) as Object
    idx = {}
    for each kind in ["vod", "series"]
        p = pools[kind]
        if p <> invalid
            for each it in p.list
                f = it.Split(m.SEP)
                if f.Count() > 6 and f[1] <> "" and not (p.hidden[f[6]] = true) and not IsAdultName(f[0])
                    k = NormT(f[0])
                    if k <> "" and idx[k] = invalid then idx[k] = it
                end if
            end for
        end if
    end for
    return idx
end function

' Listas do TMDB (via site), intercalando filmes e séries, só o que existe nesta lista
function FromTmdb(idx as Object, names as Object) as Object
    lists = []
    ut = CreateObject("roUrlTransfer")
    for each n in names
        j = HttpJsonC(ApiBase() + "/api/meta?mac=" + ut.Escape(GetDeviceMac()) + "&key=" + GetDeviceKey() + "&lista=" + n)
        if type(j) = "roAssociativeArray" and type(j.titles) = "roArray" then lists.Push(j.titles) else lists.Push([])
    end for
    out = []
    seen = {}
    mx = 0
    for each l in lists
        if l.Count() > mx then mx = l.Count()
    end for
    for i = 0 to mx - 1
        for each l in lists
            if i < l.Count() and type(l[i]) = "roArray"
                hit = invalid
                for each t in l[i]
                    if hit = invalid then hit = idx[NormT(S(t))]
                end for
                if hit <> invalid and seen[hit] <> true
                    seen[hit] = true
                    out.Push(hit)
                    if out.Count() >= 20 then return out
                end if
            end if
        end for
    end for
    return out
end function

' Apaga antes de gravar (garante que não sobra lixo do arquivo anterior)
sub WriteFresh(path as String, txt as String)
    DeleteFile(path)
    WriteAsciiFile(path, txt)
end sub
