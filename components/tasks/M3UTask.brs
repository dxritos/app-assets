' Task persistente da lista M3U: baixa, indexa por categoria (arrays leves, sem nós)
' e só cria ContentNodes da categoria pedida. Fica viva atendendo pedidos até quit=true.
sub init()
    m.top.functionName = "ExecM3U"
end sub

sub ExecM3U()
    port = CreateObject("roMessagePort")
    m.top.observeField("request", port)
    m.top.observeField("quit", port)

    m.top.phase = "download"
    txt = Download(m.top.url)
    if txt = invalid
        m.top.error = "Não foi possível baixar a lista. Confira a URL no site."
        return
    end if

    m.top.phase = "parse"
    IndexList(txt)
    txt = invalid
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

function Download(url as String) as Dynamic
    ut = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    ut.SetMessagePort(port)
    ut.SetUrl(url)
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.EnableEncodings(true)
    ut.AddHeader("User-Agent", "PlayTV/1.0 (Roku)")
    if not ut.AsyncGetToString() then return invalid
    msg = wait(180000, port)
    if type(msg) = "roUrlEvent" and msg.GetResponseCode() = 200 then return msg.GetString()
    ut.AsyncCancel()
    return invalid
end function

sub IndexList(txt as String)
    m.names = []
    m.items = {}
    q = Chr(34)
    has = false
    title = "" : logo = "" : group = ""
    count = 0
    for each line in txt.Tokenize(Chr(10))
        if Left(line, 1) = "#"
            if Left(line, 7) = "#EXTINF"
                ' título: após a vírgula que vem depois da última aspa
                lastQ = 0
                p = Instr(1, line, q)
                while p > 0
                    lastQ = p
                    p = Instr(p + 1, line, q)
                end while
                c = Instr(lastQ + 1, line, ",")
                if c > 0 then title = line.Mid(c).Trim() else title = ""
                logo = Attr(line, "tvg-logo=" + q)
                group = Attr(line, "group-title=" + q)
                if group = "" then group = "Sem categoria"
                has = true
            end if
        else if has
            u = line.Trim()
            if u <> ""
                arr = m.items[group]
                if arr = invalid
                    arr = []
                    m.items[group] = arr
                    m.names.Push(group)
                end if
                arr.Push([title, logo, u])
                count = count + 1
                if count mod 3000 = 0 then m.top.progress = count
                has = false
            end if
        end if
    end for
    m.top.progress = count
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
    for each it in m.items[name]
        n = root.CreateChild("ContentNode")
        n.setFields({ title: it[0], HDPosterUrl: it[1], url: it[2], streamFormat: FormatFor(it[2]), shortDescriptionLine2: "m3u" })
    end for
    return root
end function
