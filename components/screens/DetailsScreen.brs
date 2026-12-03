sub init()
    m.btnIndex = 0
    m.top.findNode("hints").hints = [{ k: "ok", t: "Selecionar" }, { k: "star", t: "Favoritar" }, { k: "back", t: "Voltar" }]
end sub

sub OnParams()
    m.item = m.top.params.item
    it = m.item
    m.top.findNode("title").text = it.title
    m.top.findNode("poster").uri = it.HDPosterUrl
    m.top.findNode("backdrop").uri = it.HDPosterUrl
    m.top.findNode("meta").text = ""
    BuildButtons()
    m.info = {}
    if it.shortDescriptionLine2 = "vod" and it.id <> ""
        m.task = RunTask({ cmd: "vodinfo", vodId: it.id }, "OnInfo")
    else
        AskMeta()
    end if
end sub

sub OnActive()
    if m.top.active
        BuildButtons()
        m.top.setFocus(true)
    end if
end sub

sub OnInfo(ev as Object)
    r = ev.getData()
    if not r.ok
        AskMeta()
        return
    end if
    d = r.data
    m.info = d
    ShowInfo(d)
    ' faltou sinopse, nota ou imagem de fundo: completa com o TMDB
    if d.plot = "" or d.rating = "" or d.rating = "0" or d.backdrop = "" then AskMeta()
end sub

sub AskMeta()
    m.metaTask = RunTask({ cmd: "meta", kind: "movie", title: m.item.title, mac: GetDeviceMac(), key: GetDeviceKey() }, "OnMeta")
end sub

sub OnMeta(ev as Object)
    r = ev.getData()
    if not r.ok then return
    t = r.data
    d = m.info
    if d = invalid or d.Count() = 0 then d = { year: "", duration: "", rating: "", genre: "", plot: "", director: "", cast: "", backdrop: "", poster: "" }
    if d.plot = "" then d.plot = S(t.overview)
    if (d.rating = "" or d.rating = "0") and t.rating <> invalid and t.rating > 0 then d.rating = Str(t.rating).Trim()
    if d.year = "" then d.year = S(t.year)
    if d.genre = "" then d.genre = S(t.genres)
    if d.duration = "" and t.runtime <> invalid and t.runtime > 0 then d.duration = TwoDigits(Int(t.runtime / 60)) + ":" + TwoDigits(t.runtime mod 60) + ":00"
    if d.backdrop = "" then d.backdrop = S(t.backdrop)
    if d.poster = "" then d.poster = S(t.poster)
    m.info = d
    ShowInfo(d)
end sub

sub ShowInfo(d as Object)
    meta = []
    if d.year <> "" then meta.Push(d.year)
    if d.duration <> "" then meta.Push(NiceDuration(d.duration))
    rb = m.top.findNode("rateBox")
    if d.rating <> "" and d.rating <> "0"
        r = Val(d.rating)
        txt = Str(Int(r * 10 + 0.5) / 10).Trim()
        if Instr(1, txt, ".") = 0 then txt = txt + ".0"
        m.top.findNode("rate").text = txt.Replace(".", ",")
        rb.visible = true
    else
        rb.visible = false
    end if
    if d.genre <> "" then meta.Push(d.genre)
    m.top.findNode("meta").text = meta.Join("   ·   ")
    m.top.findNode("plot").text = d.plot
    cr = []
    if d.director <> "" then cr.Push("Direção: " + d.director)
    if d.cast <> "" then cr.Push("Elenco: " + d.cast)
    m.top.findNode("credits").text = cr.Join("     ")
    if d.backdrop <> "" then m.top.findNode("backdrop").uri = d.backdrop
    if d.poster <> "" and m.item.HDPosterUrl = "" then m.top.findNode("poster").uri = d.poster
end sub

sub BuildButtons()
    tk = ""
    if m.top.params.adult <> true then tk = TitleKeyVod(TitleOf(m.item.description))
    m.resume = LoadResume(m.item.url, tk)
    m.btns = []
    if m.resume > 0
        m.btns.Push({ id: "resume", t: "Continuar " + FormatTime(m.resume) })
        m.btns.Push({ id: "start", t: "Do início" })
        m.top.findNode("resumeInfo").text = ""
    else
        m.btns.Push({ id: "start", t: "Assistir" })
        m.top.findNode("resumeInfo").text = ""
    end if
    isFav = FavSet("vod")[FavIdOf(m.item.description)] = true
    if isFav then m.btns.Push({ id: "fav", t: "Remover favorito" }) else m.btns.Push({ id: "fav", t: "Favoritar" })
    if m.btnIndex >= m.btns.Count() then m.btnIndex = 0
    Paint()
end sub

sub Paint()
    g = m.top.findNode("buttons")
    g.removeChildrenIndex(g.getChildCount(), 0)
    x = 0
    for i = 0 to m.btns.Count() - 1
        b = m.btns[i]
        w = 120 + Len(b.t) * 15
        ' arredonda para as larguras com imagem pronta (200..560, de 20 em 20)
        w = Int((w + 19) / 20) * 20
        if w < 200 then w = 200
        if w > 560 then w = 560
        f = (i = m.btnIndex)
        r = g.createChild("Poster")
        r.translation = [x, 0]
        r.width = w
        r.height = 76
        if f then r.uri = "pkg:/images/btn_on_" + w.ToStr() + ".png" else r.uri = "pkg:/images/btn_off_" + w.ToStr() + ".png"
        lbl = g.createChild("Label")
        lbl.translation = [x, 0]
        lbl.width = w
        lbl.height = 76
        lbl.horizAlign = "center"
        lbl.vertAlign = "center"
        lbl.text = b.t
        if f then lbl.color = "0x0B0B0CFF" else lbl.color = "0xFFFFFFFF"
        fnt = CreateObject("roSGNode", "Font")
        fnt.uri = "pkg:/fonts/Poppins-SemiBold.ttf"
        fnt.size = 28
        lbl.font = fnt
        x = x + w + 20
    end for
end sub

sub Activate()
    id = m.btns[m.btnIndex].id
    if id = "fav"
        ToggleFav("vod", m.item.description)
        BuildButtons()
        return
    end if
    list = CreateObject("roSGNode", "ContentNode")
    c = list.CreateChild("ContentNode")
    c.setFields({ title: m.item.title, url: m.item.url, streamFormat: m.item.streamFormat, HDPosterUrl: m.item.HDPosterUrl, shortDescriptionLine2: "vod" })
    startAt = 0
    if id = "resume" then startAt = m.resume
    cw = invalid
    if m.top.params.adult <> true then cw = { kind: "vod", compact: m.item.description }
    Navigate({ action: "push", screen: "PlayerScreen", params: { list: list, index: 0, startAt: startAt, cw: cw } })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "left" and m.btnIndex > 0
        m.btnIndex = m.btnIndex - 1
        Paint()
        return true
    else if key = "right" and m.btnIndex < m.btns.Count() - 1
        m.btnIndex = m.btnIndex + 1
        Paint()
        return true
    else if key = "OK"
        Activate()
        return true
    else if key = "play"
        m.btnIndex = 0
        Activate()
        return true
    else if key = "options"
        ToggleFav("vod", m.item.description)
        BuildButtons()
        return true
    end if
    return false
end function

' "02:04:18" -> "2h 04min" ("00:45:00" -> "45 min"); outros formatos ficam como vieram
function NiceDuration(t as String) as String
    p = t.Split(":")
    if p.Count() < 2 then return t
    h = 0 : mi = 0
    if p.Count() = 3
        h = p[0].ToInt() : mi = p[1].ToInt()
    else
        mi = p[0].ToInt()
    end if
    if h = 0 then return mi.ToStr() + " min"
    return h.ToStr() + "h " + TwoDigits(mi) + "min"
end function
