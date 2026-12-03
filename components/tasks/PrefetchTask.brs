sub init()
    m.top.functionName = "ExecPrefetch"
end sub

' silent = atualização em segundo plano (sem mensagens): só baixa se o cache tiver mais de 6 h.
sub ExecPrefetch()
    m.c = m.top.creds
    m.kind = m.top.kind
    m.SEP = Chr(1)
    m.silent = m.top.silent
    list = invalid
    if m.silent
        age = CacheAge()
        if age < 0 or age > 6 * 3600
            list = DownloadWithProgress()
            if list <> invalid then SaveAllCache(list)
        end if
    else
        list = LoadAllCache()
        if list = invalid
            list = DownloadWithProgress()
            if list <> invalid then SaveAllCache(list)
        end if
    end if
    ' libera a tela antes de calcular os episódios novos
    m.top.done = true
    if m.kind = "series"
        if list = invalid then list = LoadAllCache()
        if list <> invalid then UpdateNewEpisodes(list)
    end if
end sub

sub SetStatus(t as String)
    if not m.silent then m.top.status = t
end sub

' Séries favoritas com last_modified mais novo que o da última vez que foram abertas
sub UpdateNewEpisodes(list as Object)
    favIds = {}
    for each it in LoadFavs("series")
        f = it.Split(Chr(1))
        if f.Count() > 5 and f[5] <> "" then favIds[f[5]] = true
    end for
    ' favoritas salvas em outra lista: acha pelo nome nesta
    cur = ListId()
    other = {}
    for each e in LoadGList("fav_series")
        if e[0] <> cur then other[NormT(TitleOf(e[1]))] = true
    end for
    if other.Count() > 0
        for each it in list
            f = it.Split(Chr(1))
            if f.Count() > 5 and favIds[f[5]] <> true and other[NormT(f[0])] = true then favIds[f[5]] = true
        end for
    end if
    if favIds.Count() = 0 then return
    seen = LoadEpSeen()
    news = {}
    changed = false
    for each it in list
        f = it.Split(Chr(1))
        if f.Count() > 7 and favIds[f[5]] = true and f[7] <> ""
            id = f[5]
            if seen[id] = invalid
                seen[id] = f[7]
                changed = true
            else if f[7].ToInt() > seen[id].ToInt()
                news[id] = f[7]
            end if
        end if
    end for
    if changed then SaveEpSeen(seen)
    SaveEpNew(news)
end sub

' Baixa para arquivo mostrando MB recebidos; depois organiza mostrando "X de N"
function DownloadWithProgress() as Dynamic
    path = "tmp:/catalog_" + m.kind + ".json"
    DeleteFile(path)
    port = CreateObject("roMessagePort")
    ut = CreateObject("roUrlTransfer")
    ut.SetMessagePort(port)
    ut.SetUrl(StreamsUrl(""))
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.AddHeader("User-Agent", "NexoTV/1.0 (Roku)")
    if not ut.AsyncGetToFile(path) then return FetchXtream("")
    fs = CreateObject("roFileSystem")
    clock = CreateObject("roTimespan")
    SetStatus("Baixando o catálogo...")
    while true
        msg = wait(400, port)
        if type(msg) = "roUrlEvent"
            if msg.GetResponseCode() <> 200 then return invalid
            exit while
        end if
        st = fs.Stat(path)
        if st <> invalid and st.size <> invalid and st.size > 0
            SetStatus("Baixando o catálogo..." + Chr(10) + MB(st.size) + " recebidos")
        end if
        if clock.TotalSeconds() > 240
            ut.AsyncCancel()
            return invalid
        end if
    end while
    SetStatus("Lendo o catálogo...")
    j = ParseJson(ReadAsciiFile(path))
    DeleteFile(path)
    if type(j) <> "roArray" then return invalid
    total = j.Count()
    out = []
    base = m.c.dns
    up = "/" + m.c.user + "/" + m.c.pass + "/"
    sp = m.SEP
    i = 0
    for each st in j
        out.Push(CompactItem(st, base, up, sp))
        i = i + 1
        if i mod 2000 = 0 then SetStatus("Organizando o catálogo..." + Chr(10) + FormatCount(i) + " de " + FormatCount(total) + " títulos")
    end for
    return out
end function

function MB(bytes as Integer) as String
    v = Int(bytes / 104857.6) / 10.0
    t = Str(v).Trim()
    if Instr(1, t, ".") = 0 then t = t + ".0"
    return t.Replace(".", ",") + " MB"
end function
