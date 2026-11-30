' Task persistente da lista M3U: baixa para arquivo, indexa em blocos (pouca memória)
' e só cria ContentNodes da categoria pedida. Fica viva atendendo pedidos até quit=true.
sub init()
    m.top.functionName = "ExecM3U"
end sub

sub ExecM3U()
    port = CreateObject("roMessagePort")
    m.top.observeField("request", port)
    m.top.observeField("quit", port)

    m.top.phase = "download"
    path = Download(m.top.url)
    if path = ""
        m.top.error = "Não foi possível baixar a lista. Confira a URL no site."
        return
    end if

    m.top.phase = "parse"
    IndexFile(path)
    DeleteFile(path)
    if m.names.Count() = 0
        m.top.error = "Lista vazia ou em formato inválido."
        return
    end if

    root = CreateObject("roSGNode", "ContentNode")
    for each name in m.names
        g = root.CreateChild("ContentNode")
        g.setFields({ title: name, description: m.items[name].Count().ToStr() })
    end for
    m.top.groups = root
    m.top.phase = "ready"

    while true
        msg = wait(0, port)
        if type(msg) = "roSGNodeEvent"
            if msg.getField() = "quit" then return
            if msg.getField() = "request"
                req = msg.getData()
                m.top.content = BuildGroup(req.index)
                m.top.response = { seq: req.seq }
            end if
        end if
    end while
end sub

' Baixa direto para arquivo (não ocupa memória com o texto inteiro).
function Download(url as String) as String
    for each path in ["cachefs:/playtv.m3u", "tmp:/playtv.m3u"]
        DeleteFile(path)
        ut = CreateObject("roUrlTransfer")
        port = CreateObject("roMessagePort")
        ut.SetMessagePort(port)
        ut.SetUrl(url)
        ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
        ut.InitClientCertificates()
        ut.AddHeader("User-Agent", "PlayTV/1.0 (Roku)")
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

' Lê o arquivo em blocos de 512 KB, sempre cortando no último \n do bloco.
sub IndexFile(path as String)
    m.names = []
    m.items = {}
    m.count = 0
    m.pend = invalid
    size = FileSize(path)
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
        end for
        offset = offset + take
    end while
    m.top.progress = m.count
end sub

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
    g = m.pend.g
    arr = m.items[g]
    if arr = invalid
        arr = []
        m.items[g] = arr
        m.names.Push(g)
    end if
    ' item compacto: uma string só (título, logo, url) separada por Chr(1)
    arr.Push(m.pend.t + Chr(1) + m.pend.l + Chr(1) + u)
    m.pend = invalid
    m.count = m.count + 1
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

function BuildGroup(idx as Integer) as Object
    root = CreateObject("roSGNode", "ContentNode")
    name = m.names[idx]
    if name = invalid then return root
    sep = Chr(1)
    for each it in m.items[name]
        f = it.Split(sep)
        n = root.CreateChild("ContentNode")
        n.setFields({ title: f[0], HDPosterUrl: f[1], url: f[2], streamFormat: FormatFor(f[2]), shortDescriptionLine2: "m3u" })
    end for
    return root
end function
