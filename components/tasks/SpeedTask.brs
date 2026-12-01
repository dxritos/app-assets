' Mede download por até 8 s (ou 30 MB) em cada destino e informa em Mbps.
sub init()
    m.top.functionName = "ExecSpeed"
end sub

sub ExecSpeed()
    m.res = { net: "", srv: "", ping: "", step: "Testando a internet..." }
    Report()
    netM = Measure("https://speed.cloudflare.com/__down?bytes=30000000", "net")
    c = m.top.creds
    srvM = -1
    if c <> invalid and c.mode = "xtream" and c.dns <> invalid
        m.res.step = "Testando o servidor da lista..."
        Report()
        base = c.dns + "/player_api.php?username=" + Esc(c.user) + "&password=" + Esc(c.pass)
        clock = CreateObject("roTimespan")
        cats = GetJson(base + "&action=get_vod_categories")
        if cats <> invalid then m.res.ping = clock.TotalMilliseconds().ToStr() + " ms"
        url = ""
        if type(cats) = "roArray" and cats.Count() > 0
            vods = GetJson(base + "&action=get_vod_streams&category_id=" + S(cats[0].category_id))
            if type(vods) = "roArray" and vods.Count() > 0
                v = vods[0]
                ext = S(v.container_extension)
                if ext = "" then ext = "mp4"
                url = c.dns + "/movie/" + c.user + "/" + c.pass + "/" + S(v.stream_id) + "." + ext
            end if
        end if
        if url = "" then url = base + "&action=get_live_streams"
        srvM = Measure(url, "srv")
    end if
    m.res.step = ""
    m.res.verdict = Verdict(netM, srvM)
    Report()
    m.top.done = true
end sub

sub Report()
    m.top.status = { net: m.res.net, srv: m.res.srv, ping: m.res.ping, step: m.res.step, verdict: S(m.res.verdict) }
end sub

function Esc(t as Dynamic) as String
    return CreateObject("roUrlTransfer").Escape(S(t))
end function

function GetJson(url as String) as Dynamic
    ut = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    ut.SetMessagePort(port)
    ut.SetUrl(url)
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.AddHeader("User-Agent", "NexoTV/1.0 (Roku)")
    if not ut.AsyncGetToString() then return invalid
    msg = wait(15000, port)
    if type(msg) = "roUrlEvent" and msg.GetResponseCode() = 200 then return ParseJson(msg.GetString())
    ut.AsyncCancel()
    return invalid
end function

' Retorna Mbps (-1 = falhou) e atualiza m.res[field] ao vivo
function Measure(url as String, field as String) as Float
    path = "tmp:/speedtest.bin"
    DeleteFile(path)
    ut = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    ut.SetMessagePort(port)
    ut.SetUrl(url)
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.AddHeader("User-Agent", "NexoTV/1.0 (Roku)")
    if not ut.AsyncGetToFile(path)
        m.res[field] = "Falhou"
        return -1
    end if
    fs = CreateObject("roFileSystem")
    clock = CreateObject("roTimespan")
    started = -1
    bytes0 = 0
    size = 0
    finished = false
    while true
        msg = wait(250, port)
        st = fs.Stat(path)
        if st <> invalid and st.size <> invalid then size = st.size
        if started < 0 and size > 0
            ' começa a contar no primeiro byte (desconta o tempo de conexão)
            started = clock.TotalMilliseconds()
            bytes0 = size
        end if
        if type(msg) = "roUrlEvent"
            finished = true
            code = msg.GetResponseCode()
            if code <> 200 and code <> 206 and size < 200000
                m.res[field] = "Falhou"
                DeleteFile(path)
                return -1
            end if
        end if
        if started >= 0
            ms = clock.TotalMilliseconds() - started
            if ms > 500
                mbps = (size - bytes0) * 8.0 / (ms / 1000.0) / 1000000.0
                m.res[field] = FmtMbps(mbps)
                Report()
            end if
        end if
        if finished or clock.TotalMilliseconds() > 10000 or size > 30000000 then exit while
        if started < 0 and clock.TotalMilliseconds() > 8000 then exit while
    end while
    if not finished then ut.AsyncCancel()
    DeleteFile(path)
    if started < 0
        m.res[field] = "Sem resposta"
        return -1
    end if
    ms = clock.TotalMilliseconds() - started
    got = size - bytes0
    if got < 500000
        ' arquivo pequeno: usa o tempo total (inclui a conexão)
        ms = clock.TotalMilliseconds()
        got = size
    end if
    if ms < 1 then ms = 1
    if got < 50000
        m.res[field] = "Sem resposta"
        return -1
    end if
    mbps = got * 8.0 / (ms / 1000.0) / 1000000.0
    m.res[field] = FmtMbps(mbps)
    return mbps
end function

function FmtMbps(v as Float) as String
    if v >= 10 then return Int(v).ToStr() + " Mbps"
    t = Str(Int(v * 10) / 10.0).Trim()
    return t.Replace(".", ",") + " Mbps"
end function

function Verdict(netM as Float, srvM as Float) as String
    v = netM
    if srvM >= 0 and (v < 0 or srvM < v) then v = srvM
    if v < 0 then return "Não foi possível medir. Verifique a conexão da TV."
    who = ""
    if srvM >= 0 and netM >= 0 and srvM < netM * 0.5 then who = " O gargalo é o servidor da lista, não a sua internet."
    if v >= 25 then return "Excelente: aguenta até 4K." + who
    if v >= 12 then return "Boa: Full HD sem travar." + who
    if v >= 6 then return "Ok: HD funciona; Full HD pode travar." + who
    return "Fraca: pode travar até em HD." + who
end function
