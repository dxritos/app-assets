sub init()
    m.tiles = m.top.findNode("tiles")
    m.clock = m.top.findNode("clock")
    m.date = m.top.findNode("date")
    m.timer = m.top.findNode("clockTimer")
    m.timer.observeField("fire", "UpdateClock")
    m.timer.control = "start"
    UpdateClock()

    root = CreateObject("roSGNode", "ContentNode")
    AddTile(root, "live", "TV ao Vivo", "Canais em tempo real")
    AddTile(root, "vod", "Filmes", "Catálogo sob demanda")
    AddTile(root, "series", "Séries", "Temporadas e episódios")
    AddTile(root, "settings", "Configurações", "Conta, listas e mais")
    m.tiles.content = root
    m.tiles.observeField("itemSelected", "OnSelect")
    m.area = "tiles"
    m.cwSel = 0
    m.cwOff = 0
end sub

sub AddTile(root as Object, id as String, title as String, desc as String)
    n = root.CreateChild("ContentNode")
    n.id = id
    n.title = title
    n.description = desc
    img = id
    n.HDPosterUrl = "pkg:/images/hcard_" + img + ".png"
    ' cards com arte própria não levam o ícone pequeno
    hasArt = (id <> "settings") or CreateObject("roFileSystem").Exists("pkg:/images/hcard_settings.art")
    if not hasArt then n.SDPosterUrl = "pkg:/images/hico_" + img + ".png"
end sub

sub UpdateClock()
    m.clock.text = ClockText()
    if m.listName <> invalid then UpdateGreeting()
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
    months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
    m.date.text = days[dt.GetDayOfWeek()] + ", " + dt.GetDayOfMonth().ToStr() + " " + months[dt.GetMonth() - 1]
    ' ajusta o selo à largura do conteúdo
    rect = m.top.findNode("clockRow").boundingRect()
    pill = m.top.findNode("clockPill")
    if rect.width > 0
        pill.width = rect.width + 56
        pill.translation = [1814 + 28 - pill.width, 56]
    end if
end sub

sub OnParams()
    ui = m.top.params.userInfo
    if type(ui) <> "roAssociativeArray" then ui = {}
    m.userInfo = ui
    m.listName = S(m.top.params.name)
    UpdateGreeting()
    UpdateExpiry()
end sub

' "Acesso aos canais expira em X dias" quando faltam 7 dias ou menos
sub UpdateExpiry()
    exp = S(m.userInfo.exp).ToInt()
    eb = m.top.findNode("expBox")
    if exp <= 0
        eb.visible = false
        return
    end if
    days = Int((exp - CreateObject("roDateTime").AsSeconds()) / 86400)
    if days < 0 or days > 7
        eb.visible = false
        return
    end if
    if days = 0
        t = "Acesso aos canais expira hoje"
    else if days = 1
        t = "Acesso aos canais expira amanhã"
    else
        t = "Acesso aos canais expira em " + days.ToStr() + " dias"
    end if
    lbl = m.top.findNode("expLbl")
    lbl.text = t
    bw = lbl.boundingRect().width + 62
    m.top.findNode("expBg").width = bw
    ' fica logo abaixo do relógio (não disputa espaço com a fileira)
    eb.translation = [1842 - bw, 148]
    eb.visible = true
end sub

sub UpdateGreeting()
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    h = dt.GetHours()
    g = "Boa noite!"
    if h >= 5 and h < 12 then g = "Bom dia!"
    if h >= 12 and h < 18 then g = "Boa tarde!"
    m.top.findNode("greet").text = g
end sub

sub OnActive()
    if m.top.active
        CheckListChanges()
        LoadCwRow()
        if m.area = "cw" and m.cwItems.Count() > 0
            m.global.focusArea = "home_cw"
            m.top.setFocus(true)
        else
            SetTiles()
        end if
    end if
end sub

' ---------- Continuar assistindo ----------
sub LoadCwRow()
    m.cwItems = LoadRecent()
    has = m.cwItems.Count() > 0
    m.top.findNode("cwRow").visible = has
    ' com a fileira, os cards de cima ficam mais baixos e o título sobe
    if has
        m.top.findNode("greet").translation = [80, 170]
        m.top.findNode("greetSub").translation = [80, 246]
        m.tiles.translation = [80, 300]
        m.tiles.itemSize = [400, 360]
    else
        m.top.findNode("greet").translation = [80, 230]
        m.top.findNode("greetSub").translation = [80, 310]
        m.tiles.translation = [80, 410]
        m.tiles.itemSize = [400, 460]
        m.area = "tiles"
    end if
    if m.cwSel >= m.cwItems.Count() then m.cwSel = 0 : m.cwOff = 0
    DrawCw()
end sub

sub SetTiles()
    m.area = "tiles"
    m.global.focusArea = "tiles"
    m.tiles.setFocus(true)
    DrawCw()
end sub

function MkFont(uri as String, size as Integer) as Object
    f = CreateObject("roSGNode", "Font")
    f.uri = uri
    f.size = size
    return f
end function

sub DrawCw()
    g = m.top.findNode("cwCards")
    g.removeChildrenIndex(g.getChildCount(), 0)
    if m.cwItems = invalid then return
    VIS = 5
    if m.cwSel < m.cwOff then m.cwOff = m.cwSel
    if m.cwSel >= m.cwOff + VIS then m.cwOff = m.cwSel - VIS + 1
    for i = 0 to VIS - 1
        idx = m.cwOff + i
        if idx >= m.cwItems.Count() then exit for
        r = m.cwItems[idx]
        x = i * 348
        bg = g.createChild("Rectangle")
        bg.translation = [x, 0] : bg.width = 320 : bg.height = 180 : bg.color = "0x1A1D27FF"
        img = g.createChild("Poster")
        img.translation = [x, 0] : img.width = 320 : img.height = 180 : img.uri = S(r.img)
        img.loadWidth = 320 : img.loadHeight = 180
        if r.k = "live"
            img.loadDisplayMode = "scaleToFit"
            img.translation = [x + 60, 30] : img.width = 200 : img.height = 120
        else
            img.loadDisplayMode = "scaleToZoom"
        end if
        sub2 = ""
        tag = ""
        if r.k = "live"
            tag = "AO VIVO"
            sub2 = "Canal ao vivo"
        else
            if r.k = "vod" then tag = "Filme" else tag = S(r.e)
            ri = LoadResumeInfo(S(r.u))
            if ri.pos > 0 and ri.dur > 0
                pct = ri.pos / ri.dur
                tr = g.createChild("Rectangle")
                tr.translation = [x + 14, 164] : tr.width = 292 : tr.height = 5 : tr.color = "0xFFFFFF40"
                fl = g.createChild("Rectangle")
                fl.translation = [x + 14, 164] : fl.width = Int(292 * pct) : fl.height = 5 : fl.color = "0xE5484DFF"
                left = Int((ri.dur - ri.pos + 30) / 60)
                if left >= 60 then sub2 = "Restam " + Int(left / 60).ToStr() + "h " + TwoDigits(left mod 60) + "min" else sub2 = "Restam " + left.ToStr() + " min"
            else if r.k = "series"
                sub2 = "Próximo episódio"
            else
                sub2 = "Assistir de novo"
            end if
        end if
        mk = g.createChild("Poster")
        mk.translation = [x, 0] : mk.width = 320 : mk.height = 180 : mk.uri = "pkg:/images/cw_mask.png"
        if tag <> ""
            tb = g.createChild("Rectangle")
            tw = 24 + Len(tag) * 11
            tb.translation = [x + 12, 12] : tb.width = tw : tb.height = 30
            if r.k = "live" then tb.color = "0xFF4D6DFF" else tb.color = "0x000000A0"
            tl = g.createChild("Label")
            tl.translation = [x + 12, 12] : tl.width = tw : tl.height = 30 : tl.horizAlign = "center" : tl.vertAlign = "center"
            tl.text = tag : tl.color = "0xFFFFFFFF" : tl.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 16)
        end if
        focused = (m.area = "cw" and idx = m.cwSel)
        if focused
            rg = g.createChild("Poster")
            rg.translation = [x, 0] : rg.width = 320 : rg.height = 180 : rg.uri = "pkg:/images/cw_ring.png"
        end if
        t = g.createChild("Label")
        t.translation = [x, 192] : t.width = 320 : t.text = S(r.t)
        if focused then t.color = "0xFFFFFFFF" else t.color = "0xD8DCE6FF"
        t.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 22)
        s2 = g.createChild("Label")
        s2.translation = [x, 224] : s2.width = 320 : s2.text = sub2 : s2.color = "0x8A90A2FF"
        s2.font = MkFont("pkg:/fonts/Inter-Regular.otf", 19)
    end for
end sub

sub OpenCw()
    r = m.cwItems[m.cwSel]
    if r.k = "live"
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: "live", playCompact: r.c } })
    else if r.k = "vod"
        list = BuildNodesFrom([r.c], "vod")
        Navigate({ action: "push", screen: "PlayerScreen", params: { list: list, index: 0, startAt: -1, cw: { kind: "vod", compact: r.c } } })
    else
        f = r.c.Split(Chr(1))
        while f.Count() < 6
            f.Push("")
        end while
        Navigate({ action: "push", screen: "EpisodesScreen", params: { seriesId: f[5], title: f[0], poster: f[1], compact: r.c, autoplay: true } })
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if m.area = "tiles" and key = "down" and m.cwItems <> invalid and m.cwItems.Count() > 0
        m.area = "cw"
        m.global.focusArea = "home_cw"
        m.top.setFocus(true)
        if m.cwSel < m.cwOff then m.cwSel = m.cwOff
        DrawCw()
        return true
    end if
    if m.area = "cw"
        if key = "up" or key = "back"
            SetTiles()
            return true
        else if key = "left"
            if m.cwSel > 0 then m.cwSel = m.cwSel - 1 : DrawCw()
            return true
        else if key = "right"
            if m.cwSel < m.cwItems.Count() - 1 then m.cwSel = m.cwSel + 1 : DrawCw()
            return true
        else if key = "OK"
            OpenCw()
            return true
        end if
        return true
    end if
    return false
end function

sub OnSelect()
    id = m.tiles.content.getChild(m.tiles.itemSelected).id
    if id = "settings"
        Navigate({ action: "push", screen: "SettingsScreen", params: { userInfo: m.userInfo, name: m.listName } })
    else
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: id } })
    end if
end sub

' ---------- Lista editada no celular/painel: recarrega sozinha ----------
' Ao voltar para a Home (no máximo 1 vez por minuto) confere se a lista aberta mudou.
sub CheckListChanges()
    if m.firstShown <> true
        m.firstShown = true
        m.listClock = CreateObject("roTimespan")
        return
    end if
    if m.listClock.TotalSeconds() < 60 or m.listTask <> invalid then return
    m.listClock.Mark()
    m.listTask = RunTask({ cmd: "device", mac: GetDeviceMac(), key: GetDeviceKey() }, "OnListsChecked")
end sub

sub OnListsChecked(ev as Object)
    r = ev.getData()
    m.listTask = invalid
    if not r.ok or not m.top.active then return
    c = m.global.creds
    if c = invalid or c.id = invalid then return
    last = LoadLastPlaylistData()
    for each p in r.data
        if S(p.id) = S(c.id)
            changed = (last = invalid) or S(p.updatedAt) <> S(last.updatedAt)
            if changed and last <> invalid
                SaveLastPlaylistData(p)
                Navigate({ action: "login", creds: PlaylistToCreds(p) })
            end if
            return
        end if
    end for
end sub
