' ---------- Conversão / strings ----------
function S(v as Dynamic) as String
    if v = invalid then return ""
    if GetInterface(v, "ifToStr") <> invalid then return v.ToStr()
    return ""
end function

function NormalizeUrl(u as String, stripSlash as Boolean) as String
    u = u.Trim()
    if u = "" then return u
    l = LCase(u)
    if Left(l, 7) <> "http://" and Left(l, 8) <> "https://" then u = "http://" + u
    if stripSlash
        while Right(u, 1) = "/"
            u = Left(u, Len(u) - 1)
        end while
    end if
    return u
end function

function FormatFor(url as String) as String
    u = LCase(url)
    q = Instr(1, u, "?")
    if q > 0 then u = Left(u, q - 1)
    if Right(u, 4) = ".mp4" or Right(u, 4) = ".m4v" or Right(u, 4) = ".mov" then return "mp4"
    if Right(u, 4) = ".mkv" then return "mkv"
    if Right(u, 4) = ".mpd" then return "dash"
    if Right(u, 4) = ".mp3" then return "mp3"
    return "hls"
end function

' ---------- Servidor / identidade do dispositivo ----------
function ApiBase() as String
    return "https://playtv.farias.app.br"
end function

function DeviceHash(salt as String) as String
    di = CreateObject("roDeviceInfo")
    ba = CreateObject("roByteArray")
    ba.FromAsciiString(di.GetChannelClientId() + "|" + salt)
    d = CreateObject("roEVPDigest")
    d.Setup("sha256")
    return UCase(d.Process(ba))
end function

' MAC virtual estável (derivado do ID do dispositivo; a Roku não expõe o MAC real)
function GetDeviceMac() as String
    h = DeviceHash("playtv-mac")
    parts = []
    for i = 0 to 5
        parts.Push(Mid(h, i * 2 + 1, 2))
    end for
    return parts.Join(":")
end function

' Senha de 6 dígitos estável (sobrevive a reinstalação)
function GetDeviceKey() as String
    b = CreateObject("roByteArray")
    b.FromHexString(DeviceHash("playtv-key"))
    n = (b[0] * 65536 + b[1] * 256 + b[2]) mod 900000
    return (n + 100000).ToStr()
end function

function LoadLastPlaylist() as Integer
    sec = CreateObject("roRegistrySection", "playtv")
    if not sec.Exists("last") then return 0
    return sec.Read("last").ToInt()
end function

sub SaveLastPlaylist(id as Integer)
    sec = CreateObject("roRegistrySection", "playtv")
    sec.Write("last", id.ToStr())
    sec.Flush()
end sub

function PlaylistToCreds(p as Object) as Object
    if p.type = "m3u"
        ' Link get.php de servidor Xtream: usa a API (bem mais leve que baixar a lista inteira)
        xt = M3UToXtream(S(p.url))
        if xt <> invalid
            xt.id = p.id : xt.name = p.name : xt.fallbackUrl = p.url
            return xt
        end if
        return { mode: "m3u", url: p.url, id: p.id, name: p.name }
    end if
    return { mode: "xtream", dns: p.dns, user: p.user, pass: p.pass, id: p.id, name: p.name }
end function

function QueryParam(url as String, name as String) as String
    for each sep in ["?", "&"]
        key = sep + name + "="
        i = Instr(1, LCase(url), LCase(key))
        if i > 0
            st = i + Len(key)
            en = Instr(st, url, "&")
            if en = 0 then en = Len(url) + 1
            return CreateObject("roUrlTransfer").Unescape(Mid(url, st, en - st))
        end if
    end for
    return ""
end function

function M3UToXtream(url as String) as Dynamic
    i = Instr(1, LCase(url), "/get.php")
    if i = 0 then return invalid
    user = QueryParam(url, "username")
    pass = QueryParam(url, "password")
    if user = "" or pass = "" then return invalid
    return { mode: "xtream", dns: Left(url, i - 1), user: user, pass: pass }
end function

' ---------- Tasks (somente render thread) ----------
function RunTask(req as Object, cb as String) as Object
    t = CreateObject("roSGNode", "ApiTask")
    req.creds = m.global.creds
    t.request = req
    t.observeField("response", cb)
    t.control = "RUN"
    return t
end function

sub Navigate(nav as Object)
    m.top.navigate = nav
end sub

function TwoDigits(n as Integer) as String
    if n < 10 then return "0" + n.ToStr()
    return n.ToStr()
end function

function ClockText() as String
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    return TwoDigits(dt.GetHours()) + ":" + TwoDigits(dt.GetMinutes())
end function
