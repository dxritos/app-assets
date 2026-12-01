' Catálogo persistente de uma seção (TV ao vivo / Filmes / Séries / lista M3U).
' Itens guardados como string compacta: título|pôster|url|formato|tipo|id (separador Chr(1)).
' Só cria ContentNodes do que vai para a tela (categoria aberta ou resultado de busca).
sub init()
    m.top.functionName = "ExecCatalog"
end sub

sub ExecCatalog()
    port = CreateObject("roMessagePort")
    m.top.observeField("request", port)
    m.top.observeField("quit", port)
    m.SEP = Chr(1)
    m.PAGE = 120
    m.kind = m.top.kind
    m.c = m.top.creds
    m.names = []
    m.ids = []
    m.items = {}        ' nome/índice -> array de itens compactos
    m.cacheOrder = []
    m.all = invalid     ' seção inteira (busca Xtream)

    if m.kind = "m3u"
        if not LoadM3U() then return
    else
        if not LoadXtreamCategories() then return
    end if

    root = CreateObject("roSGNode", "ContentNode")
    for i = 0 to m.names.Count() - 1
        g = root.CreateChild("ContentNode")
        g.title = m.names[i]
        if m.kind = "m3u" then g.id = m.names[i] else g.id = m.ids[i]
        if m.kind = "m3u" then g.description = m.items[m.names[i]].Count().ToStr()
    end for
    m.top.groups = root
    m.top.phase = "ready"

    while true
        msg = wait(0, port)
        if type(msg) = "roSGNodeEvent"
            f = msg.getField()
            if f = "quit" then return
            if f = "request"
                req = msg.getData()
                if req.type = "more"
                    ' próxima página da última lista enviada
                    if m.lastList <> invalid and req.listSeq = m.lastSeq
                        m.top.content = BuildNodesRange(m.lastList, m.kind, req.offset, m.PAGE)
                        m.top.response = { seq: req.seq, ok: true, more: true, offset: req.offset, total: m.lastList.Count() }
                    end if
                else
                    HandleList(req)
                end if
            end if
        end if
    end while
end sub

sub HandleList(req as Object)
                if req.type = "search"
                    list = Search(LCase(S(req.query).Trim()), req.index, req.exclude)
                else if req.type = "all"
                    list = AllItems(req.exclude)
                else
                    list = CategoryItems(req.index)
                end if
                if list = invalid
                    m.top.response = { seq: req.seq, ok: false, error: "Falha ao carregar. Tente novamente." }
                else
                    m.lastList = list
                    m.lastSeq = req.seq
                    m.top.content = BuildNodesRange(list, m.kind, 0, m.PAGE)
                    m.top.response = { seq: req.seq, ok: true, total: list.Count(), offset: 0 }
                end if
end sub

' ---------- Itens ----------
function CategoryItems(idx as Integer) as Dynamic
    if idx < 0 or idx >= m.names.Count() then return []
    if m.kind = "m3u" then return m.items[m.names[idx]]
    key = "c" + idx.ToStr()
    if m.items[key] <> invalid then return m.items[key]
    list = FetchXtream("&category_id=" + m.ids[idx])
    if list = invalid then return invalid
    m.items[key] = list
    m.cacheOrder.Push(key)
    if m.cacheOrder.Count() > 6 then m.items.Delete(m.cacheOrder.Shift())
    return list
end function

' Itens da seção inteira, sem as categorias excluídas (controle parental)
' Títulos em minúsculas por lista (calculado uma vez; acelera as buscas seguintes)
function LowerIndex(pool as Object) as Object
    if m.lowCache = invalid then m.lowCache = []
    for each e in m.lowCache
        if e.ref.Count() = pool.Count() and e.first = pool[0] then return e.low
    end for
    low = []
    sep = m.SEP
    for each it in pool
        low.Push(LCase(Left(it, Instr(1, it, sep) - 1)))
    end for
    m.lowCache.Push({ ref: pool, first: pool[0], low: low })
    if m.lowCache.Count() > 8 then m.lowCache.Shift()
    return low
end function

function SectionPools(exclude as Dynamic) as Dynamic
    ex = {}
    exIds = {}
    if type(exclude) = "roArray"
        for each x in exclude
            ex[x.ToStr()] = true
            if m.kind <> "m3u" and x < m.ids.Count() then exIds[m.ids[x]] = true
        end for
    end if
    pools = []
    if m.kind = "m3u"
        for i = 0 to m.names.Count() - 1
            if ex[i.ToStr()] <> true then pools.Push(m.items[m.names[i]])
        end for
    else
        if m.all = invalid
            m.top.phase = "searchload"
            m.all = FetchXtream("")
            m.top.phase = "ready"
            if m.all = invalid then return invalid
        end if
        if exIds.Count() = 0
            pools.Push(m.all)
        else
            keep = []
            for each it in m.all
                f = it.Split(m.SEP)
                if not (f.Count() > 6 and exIds[f[6]] = true) then keep.Push(it)
            end for
            pools.Push(keep)
        end if
    end if
    return pools
end function

' "Todos": seção inteira de A a Z (cache por filtro)
function AllItems(exclude as Dynamic) as Dynamic
    sig = FormatJson(exclude)
    if m.allSorted <> invalid and m.allSig = sig then return m.allSorted
    pools = SectionPools(exclude)
    if pools = invalid then return invalid
    out = []
    for each pool in pools
        out.Append(pool)
    end for
    out.Sort("i")
    m.allSorted = out
    m.allSig = sig
    return out
end function

function Search(q as String, idx as Integer, exclude as Dynamic) as Dynamic
    if q = "" then return []
    if idx >= 0
        p = CategoryItems(idx)
        if p = invalid then return invalid
        pools = [p]
    else
        pools = SectionPools(exclude)
        if pools = invalid then return invalid
    end if
    out = []
    for each pool in pools
        low = LowerIndex(pool)
        n = pool.Count() - 1
        for k = 0 to n
            if Instr(1, low[k], q) > 0
                out.Push(pool[k])
                if out.Count() >= 300 then return out
            end if
        end for
    end for
    return out
end function

' ---------- Xtream ----------
function XtBase() as String
    ut = CreateObject("roUrlTransfer")
    return m.c.dns + "/player_api.php?username=" + ut.Escape(m.c.user) + "&password=" + ut.Escape(m.c.pass)
end function

function LoadXtreamCategories() as Boolean
    m.top.phase = "download"
    j = HttpJsonC(XtBase() + "&action=get_" + m.kind + "_categories")
    if type(j) <> "roArray"
        m.top.error = "Falha ao carregar categorias. Verifique a lista no site."
        return false
    end if
    for each cat in j
        m.names.Push(S(cat.category_name))
        m.ids.Push(S(cat.category_id))
    end for
    if m.names.Count() = 0
        m.top.error = "Nenhuma categoria nesta seção."
        return false
    end if
    return true
end function

function FetchXtream(extra as String) as Dynamic
    action = "get_live_streams"
    if m.kind = "vod" then action = "get_vod_streams"
    if m.kind = "series" then action = "get_series"
    j = HttpJsonC(XtBase() + "&action=" + action + extra)
    if type(j) <> "roArray" then return invalid
    out = []
    base = m.c.dns
    up = "/" + m.c.user + "/" + m.c.pass + "/"
    sp = m.SEP
    for each st in j
        if m.kind = "live"
            id = S(st.stream_id)
            out.Push(S(st.name) + sp + S(st.stream_icon) + sp + base + "/live" + up + id + ".m3u8" + sp + "hls" + sp + "live" + sp + id + sp + S(st.category_id))
        else if m.kind = "vod"
            id = S(st.stream_id)
            ext = S(st.container_extension)
            if ext = "" then ext = "mp4"
            out.Push(S(st.name) + sp + S(st.stream_icon) + sp + base + "/movie" + up + id + "." + ext + sp + FormatFor("x." + ext) + sp + "vod" + sp + id + sp + S(st.category_id))
        else
            out.Push(S(st.name) + sp + S(st.cover) + sp + "" + sp + "" + sp + "series" + sp + S(st.series_id) + sp + S(st.category_id))
        end if
    end for
    return out
end function

function HttpJsonC(url as String) as Dynamic
    ut = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    ut.SetMessagePort(port)
    ut.SetUrl(url)
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.EnableEncodings(true)
    ut.AddHeader("User-Agent", "NexoTV/1.0 (Roku)")
    if not ut.AsyncGetToString() then return invalid
    msg = wait(60000, port)
    if type(msg) = "roUrlEvent" and msg.GetResponseCode() = 200 then return ParseJson(msg.GetString())
    ut.AsyncCancel()
    return invalid
end function

' ---------- M3U (arquivo lido em blocos) ----------
function LoadM3U() as Boolean
    m.top.phase = "download"
    path = DownloadFile(m.top.url)
    if path = ""
        m.top.error = "Não foi possível baixar a lista. Confira a URL no site."
        return false
    end if
    m.top.phase = "parse"
    m.count = 0
    m.skipped = 0
    m.full = false
    m.pend = invalid
    size = FileSize(path)
    if size > 120 * 1024 * 1024
        DeleteFile(path)
        m.top.error = "Esta lista é grande demais para a TV (" + Int(size / 1048576).ToStr() + " MB). Cadastre no site no formato Xtream (DNS, usuário e senha)."
        return false
    end if
    chunk = 524288
    offset = 0
    ba = CreateObject("roByteArray")
    while offset < size
        n = chunk
        if offset + n > size then n = size - offset
        ba.ReadFile(path, offset, n)
        cnt = ba.Count()
        if cnt = 0 then exit while
        take = cnt
        if offset + cnt < size
            i = cnt - 1
            while i >= 0 and ba[i] <> 10
                i = i - 1
            end while
            if i >= 0
                take = i + 1
                if take < cnt then ba.ReadFile(path, offset, take)
            end if
        end if
        for each line in ba.ToAsciiString().Split(Chr(10))
            ParseLine(line)
            if m.full then exit for
        end for
        if m.full then exit while
        offset = offset + take
    end while
    DeleteFile(path)
    m.top.progress = m.count
    if m.names.Count() = 0
        m.top.error = "Lista vazia ou em formato inválido."
        return false
    end if
    return true
end function

function DownloadFile(url as String) as String
    for each path in ["cachefs:/playtv.m3u", "tmp:/playtv.m3u"]
        DeleteFile(path)
        ut = CreateObject("roUrlTransfer")
        port = CreateObject("roMessagePort")
        ut.SetMessagePort(port)
        ut.SetUrl(url)
        ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
        ut.InitClientCertificates()
        ut.AddHeader("User-Agent", "NexoTV/1.0 (Roku)")
        if ut.AsyncGetToFile(path)
            msg = wait(300000, port)
            if type(msg) = "roUrlEvent"
                if msg.GetResponseCode() = 200 and FileSize(path) > 0 then return path
                if msg.GetResponseCode() > 0 then return ""
            else
                ut.AsyncCancel()
                return ""
            end if
        end if
    end for
    return ""
end function

function FileSize(path as String) as Integer
    st = CreateObject("roFileSystem").Stat(path)
    if st = invalid or st.size = invalid then return 0
    return st.size
end function

sub ParseLine(line as String)
    if Left(line, 1) = "#"
        if Left(line, 7) = "#EXTINF"
            q = Chr(34)
            lastQ = 0
            p = Instr(1, line, q)
            while p > 0
                lastQ = p
                p = Instr(p + 1, line, q)
            end while
            c = Instr(lastQ + 1, line, ",")
            title = ""
            if c > 0 then title = line.Mid(c).Trim()
            group = Attr(line, "group-title=" + q)
            if group = "" then group = "Sem categoria"
            m.pend = { t: title, l: Attr(line, "tvg-logo=" + q), g: group }
        end if
        return
    end if
    if m.pend = invalid then return
    u = line.Trim()
    if u = "" then return
    ' Na seção da lista M3U entram só canais: filmes/séries de listas mistas ficam de fora (economiza memória)
    lu = LCase(u)
    if Instr(1, lu, "/movie/") > 0 or Instr(1, lu, "/series/") > 0 or Right(lu, 4) = ".mp4" or Right(lu, 4) = ".mkv" or Right(lu, 4) = ".avi"
        m.pend = invalid
        m.skipped = m.skipped + 1
        return
    end if
    g = m.pend.g
    arr = m.items[g]
    if arr = invalid
        arr = []
        m.items[g] = arr
        m.names.Push(g)
    end if
    sp = m.SEP
    arr.Push(m.pend.t + sp + m.pend.l + sp + u + sp + FormatFor(u) + sp + "m3u" + sp + "" + sp + g)
    m.pend = invalid
    m.count = m.count + 1
    if m.count >= 40000 then m.full = true
    if m.count mod 3000 = 0 then m.top.progress = m.count
end sub

function Attr(line as String, key as String) as String
    i = Instr(1, line, key)
    if i = 0 then return ""
    st = i + Len(key)
    en = Instr(st, line, Chr(34))
    if en = 0 then return ""
    return Mid(line, st, en - st)
end function
