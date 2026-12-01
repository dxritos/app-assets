' Funções compartilhadas entre CatalogTask e PrefetchTask (usam m.c, m.kind, m.SEP)
function XtBase() as String
    ut = CreateObject("roUrlTransfer")
    return m.c.dns + "/player_api.php?username=" + ut.Escape(m.c.user) + "&password=" + ut.Escape(m.c.pass)
end function

function StreamsUrl(extra as String) as String
    action = "get_live_streams"
    if m.kind = "vod" then action = "get_vod_streams"
    if m.kind = "series" then action = "get_series"
    return XtBase() + "&action=" + action + extra
end function

function FetchXtream(extra as String) as Dynamic
    j = HttpJsonC(StreamsUrl(extra))
    return CompactList(j)
end function

function CompactList(j as Dynamic) as Dynamic
    if type(j) <> "roArray" then return invalid
    out = []
    base = m.c.dns
    up = "/" + m.c.user + "/" + m.c.pass + "/"
    sp = m.SEP
    for each st in j
        out.Push(CompactItem(st, base, up, sp))
    end for
    return out
end function

function CompactItem(st as Object, base as String, up as String, sp as String) as String
    if m.kind = "live"
        id = S(st.stream_id)
        return S(st.name) + sp + S(st.stream_icon) + sp + base + "/live" + up + id + ".m3u8" + sp + "hls" + sp + "live" + sp + id + sp + S(st.category_id)
    else if m.kind = "vod"
        id = S(st.stream_id)
        ext = S(st.container_extension)
        if ext = "" then ext = "mp4"
        return S(st.name) + sp + S(st.stream_icon) + sp + base + "/movie" + up + id + "." + ext + sp + FormatFor("x." + ext) + sp + "vod" + sp + id + sp + S(st.category_id) + sp + S(st.added) + sp + S(st.rating)
    end if
    return S(st.name) + sp + S(st.cover) + sp + "" + sp + "" + sp + "series" + sp + S(st.series_id) + sp + S(st.category_id) + sp + S(st.last_modified) + sp + S(st.rating)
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

' ---------- Cache do catálogo completo ----------
function CachePath() as String
    ba = CreateObject("roByteArray")
    ba.FromAsciiString(m.c.dns + "|" + m.c.user + "|" + m.kind)
    d = CreateObject("roEVPDigest")
    d.Setup("md5")
    return "cachefs:/cat_" + Left(d.Process(ba), 16) + ".txt"
end function

' Idade do cache em segundos (-1 = não existe)
function CacheAge() as Integer
    path = CachePath()
    fs = CreateObject("roFileSystem")
    if not fs.Exists(path) then return -1
    txt = ReadAsciiFile(path)
    nl = Instr(1, txt, Chr(10))
    if nl = 0 then return -1
    return CreateObject("roDateTime").AsSeconds() - Left(txt, nl - 1).ToInt()
end function

' Usa o cache por até 7 dias; a atualização acontece em segundo plano (a cada 6 h)
function LoadAllCache() as Dynamic
    path = CachePath()
    if not CreateObject("roFileSystem").Exists(path) then return invalid
    txt = ReadAsciiFile(path)
    if txt = "" then return invalid
    nl = Instr(1, txt, Chr(10))
    if nl = 0 then return invalid
    ts = Left(txt, nl - 1).ToInt()
    if CreateObject("roDateTime").AsSeconds() - ts > 7 * 24 * 3600 then return invalid
    return txt.Mid(nl).Split(Chr(2))
end function

sub SaveAllCache(list as Object)
    if list.Count() = 0 then return
    WriteAsciiFile(CachePath(), CreateObject("roDateTime").AsSeconds().ToStr() + Chr(10) + list.Join(Chr(2)))
end sub
