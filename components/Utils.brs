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

' ---------- Registro (credenciais) ----------
function LoadCreds() as Dynamic
    sec = CreateObject("roRegistrySection", "playtv")
    if not sec.Exists("creds") then return invalid
    c = ParseJson(sec.Read("creds"))
    if type(c) <> "roAssociativeArray" or c.mode = invalid then return invalid
    return c
end function

sub SaveCreds(c as Object)
    sec = CreateObject("roRegistrySection", "playtv")
    sec.Write("creds", FormatJson(c))
    sec.Flush()
end sub

sub ClearCreds()
    sec = CreateObject("roRegistrySection", "playtv")
    sec.Delete("creds")
    sec.Flush()
end sub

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
