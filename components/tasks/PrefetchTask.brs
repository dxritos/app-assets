sub init()
    m.top.functionName = "ExecPrefetch"
end sub

sub ExecPrefetch()
    m.c = m.top.creds
    m.kind = m.top.kind
    m.SEP = Chr(1)
    if LoadAllCache() = invalid
        list = DownloadWithProgress()
        if list <> invalid then SaveAllCache(list)
    end if
    m.top.done = true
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
    m.top.status = "Baixando o catálogo..."
    while true
        msg = wait(400, port)
        if type(msg) = "roUrlEvent"
            if msg.GetResponseCode() <> 200 then return invalid
            exit while
        end if
        st = fs.Stat(path)
        if st <> invalid and st.size <> invalid and st.size > 0
            m.top.status = "Baixando o catálogo..." + Chr(10) + MB(st.size) + " recebidos"
        end if
        if clock.TotalSeconds() > 240
            ut.AsyncCancel()
            return invalid
        end if
    end while
    m.top.status = "Lendo o catálogo..."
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
        if i mod 2000 = 0 then m.top.status = "Organizando o catálogo..." + Chr(10) + FormatCount(i) + " de " + FormatCount(total) + " títulos"
    end for
    return out
end function

function MB(bytes as Integer) as String
    v = Int(bytes / 104857.6) / 10.0
    t = Str(v).Trim()
    if Instr(1, t, ".") = 0 then t = t + ".0"
    return t.Replace(".", ",") + " MB"
end function
