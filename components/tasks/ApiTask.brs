' Task de rede: login (M3U / Xtream Codes), categorias, streams e séries.
sub init()
    m.top.functionName = "ExecRequest"
end sub

sub ExecRequest()
    req = m.top.request
    c = req.creds
    res = { ok: false, error: "", seq: req.seq }

    if req.cmd = "device"
        ut = CreateObject("roUrlTransfer")
        txt = HttpGet(ApiBase() + "/api/device.php?mac=" + ut.Escape(req.mac) + "&key=" + req.key, 20000)
        j = invalid
        if txt <> invalid then j = ParseJson(txt)
        if m.lastCode = 200 and type(j) = "roAssociativeArray" and type(j.playlists) = "roArray"
            res.ok = true
            res.data = j.playlists
        else if type(j) = "roAssociativeArray" and j.error <> invalid
            res.error = S(j.error)
        else
            res.error = "Sem conexão com o servidor. Tentando novamente..."
        end if

    else if req.cmd = "login"
        if c.mode = "m3u" then LoginM3U(c, res) else LoginXtream(c, res)

    else if req.cmd = "categories"
        j = HttpJson(XtBase(c) + "&action=get_" + req.kind + "_categories")
        if type(j) = "roArray"
            root = CreateObject("roSGNode", "ContentNode")
            for each cat in j
                n = root.CreateChild("ContentNode")
                n.id = S(cat.category_id)
                n.title = S(cat.category_name)
            end for
            m.top.content = root
            res.ok = true
        else
            res.error = "Falha ao carregar categorias."
        end if

    else if req.cmd = "streams"
        action = "get_live_streams"
        if req.kind = "vod" then action = "get_vod_streams"
        if req.kind = "series" then action = "get_series"
        j = HttpJson(XtBase(c) + "&action=" + action + "&category_id=" + S(req.categoryId))
        if type(j) = "roArray"
            m.top.content = BuildStreams(j, req.kind, c)
            res.ok = true
        else
            res.error = "Falha ao carregar conteúdo."
        end if

    else if req.cmd = "seriesinfo"
        j = HttpJson(XtBase(c) + "&action=get_series_info&series_id=" + S(req.seriesId))
        if type(j) = "roAssociativeArray"
            m.top.content = BuildEpisodes(j, c)
            info = j.info
            if type(info) <> "roAssociativeArray" then info = {}
            res.data = { title: S(info.name), plot: S(info.plot), cover: S(info.cover), genre: S(info.genre), year: Left(S(info.releaseDate), 4) }
            res.ok = true
        else
            res.error = "Falha ao carregar a série."
        end if
    end if

    m.top.response = res
end sub

' ---------- Login ----------
sub LoginM3U(c as Object, res as Object)
    txt = HttpGet(c.url, 60000)
    if txt = invalid
        res.error = "Não foi possível baixar a lista. Verifique a URL."
        return
    end if
    root = ParseM3U(txt)
    if root.getChildCount() = 0
        res.error = "Lista vazia ou em formato inválido."
        return
    end if
    m.top.content = root
    res.ok = true
end sub

sub LoginXtream(c as Object, res as Object)
    j = HttpJson(XtBase(c))
    if type(j) <> "roAssociativeArray"
        res.error = "Servidor não respondeu. Verifique o DNS."
        return
    end if
    ui = j.user_info
    if type(ui) <> "roAssociativeArray" or S(ui.auth) <> "1"
        res.error = "Usuário ou senha inválidos."
        return
    end if
    status = LCase(S(ui.status))
    if status <> "" and status <> "active"
        res.error = "Conta inativa ou expirada (" + S(ui.status) + ")."
        return
    end if
    res.ok = true
    res.data = { username: S(ui.username), exp: S(ui.exp_date), maxCon: S(ui.max_connections) }
end sub

' ---------- Xtream ----------
function XtBase(c as Object) as String
    ut = CreateObject("roUrlTransfer")
    return c.dns + "/player_api.php?username=" + ut.Escape(c.user) + "&password=" + ut.Escape(c.pass)
end function

function BuildStreams(list as Object, kind as String, c as Object) as Object
    root = CreateObject("roSGNode", "ContentNode")
    for each st in list
        n = root.CreateChild("ContentNode")
        n.addFields({ kind: kind })
        n.title = S(st.name)
        if kind = "live"
            n.id = S(st.stream_id)
            n.HDPosterUrl = S(st.stream_icon)
            n.url = c.dns + "/live/" + c.user + "/" + c.pass + "/" + n.id + ".m3u8"
            n.streamFormat = "hls"
        else if kind = "vod"
            ext = S(st.container_extension)
            if ext = "" then ext = "mp4"
            n.id = S(st.stream_id)
            n.HDPosterUrl = S(st.stream_icon)
            n.url = c.dns + "/movie/" + c.user + "/" + c.pass + "/" + n.id + "." + ext
            n.streamFormat = FormatFor("x." + ext)
        else
            n.id = S(st.series_id)
            n.HDPosterUrl = S(st.cover)
        end if
    end for
    return root
end function

function BuildEpisodes(j as Object, c as Object) as Object
    root = CreateObject("roSGNode", "ContentNode")
    eps = j.episodes
    if type(eps) <> "roAssociativeArray" then return root
    nums = []
    for each k in eps.Keys()
        nums.Push(k.ToInt())
    end for
    nums.Sort()
    for each num in nums
        list = eps[num.ToStr()]
        if type(list) = "roArray" and list.Count() > 0
            season = root.CreateChild("ContentNode")
            season.title = "Temporada " + num.ToStr()
            for each e in list
                ext = S(e.container_extension)
                if ext = "" then ext = "mp4"
                it = season.CreateChild("ContentNode")
                it.addFields({ kind: "episode" })
                it.id = S(e.id)
                it.title = "E" + S(e.episode_num) + "  ·  " + S(e.title)
                it.url = c.dns + "/series/" + c.user + "/" + c.pass + "/" + it.id + "." + ext
                it.streamFormat = FormatFor("x." + ext)
                if type(e.info) = "roAssociativeArray" then it.HDPosterUrl = S(e.info.movie_image)
            end for
        end if
    end for
    return root
end function

' ---------- M3U ----------
function ParseM3U(txt as String) as Object
    root = CreateObject("roSGNode", "ContentNode")
    groups = {}
    info = invalid
    for each raw in txt.Tokenize(Chr(10))
        line = raw.Trim()
        if Left(line, 7) = "#EXTINF"
            info = { title: M3UTitle(line), logo: M3UAttr(line, "tvg-logo"), group: M3UAttr(line, "group-title") }
        else if line <> "" and Left(line, 1) <> "#" and info <> invalid
            g = info.group
            if g = "" then g = "Sem categoria"
            gn = groups[g]
            if gn = invalid
                gn = root.CreateChild("ContentNode")
                gn.title = g
                groups[g] = gn
            end if
            it = gn.CreateChild("ContentNode")
            it.addFields({ kind: "m3u" })
            it.title = info.title
            it.HDPosterUrl = info.logo
            it.url = line
            it.streamFormat = FormatFor(line)
            info = invalid
        end if
    end for
    return root
end function

function M3UTitle(line as String) as String
    q = 0
    i = Instr(1, line, Chr(34))
    while i > 0
        q = i
        i = Instr(q + 1, line, Chr(34))
    end while
    cpos = Instr(q + 1, line, ",")
    if cpos = 0 then return ""
    return line.Mid(cpos).Trim()
end function

function M3UAttr(line as String, name as String) as String
    key = name + "=" + Chr(34)
    i = Instr(1, line, key)
    if i = 0 then return ""
    st = i + Len(key)
    en = Instr(st, line, Chr(34))
    if en = 0 then return ""
    return Mid(line, st, en - st)
end function

' ---------- HTTP ----------
function HttpGet(url as String, timeoutMs as Integer) as Dynamic
    ut = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    ut.SetMessagePort(port)
    ut.SetUrl(url)
    ut.SetCertificatesFile("common:/certs/ca-bundle.crt")
    ut.InitClientCertificates()
    ut.EnableEncodings(true)
    ut.RetainBodyOnError(true)
    m.lastCode = 0
    ut.AddHeader("User-Agent", "PlayTV/1.0 (Roku)")
    if not ut.AsyncGetToString() then return invalid
    msg = wait(timeoutMs, port)
    if type(msg) = "roUrlEvent"
        m.lastCode = msg.GetResponseCode()
        if m.lastCode = 200 or Left(url, Len(ApiBase())) = ApiBase() then return msg.GetString()
        return invalid
    end if
    ut.AsyncCancel()
    return invalid
end function

function HttpJson(url as String) as Dynamic
    txt = HttpGet(url, 30000)
    if txt = invalid or txt = "" then return invalid
    return ParseJson(txt)
end function
