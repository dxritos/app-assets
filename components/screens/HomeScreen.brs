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
    m.top.findNode("expBg").width = lbl.boundingRect().width + 62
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
    anim = m.top.findNode("bgAnim")
    if m.top.active
        m.tiles.setFocus(true)
        anim.control = "start"
    else
        anim.control = "pause"
    end if
end sub

sub OnSelect()
    id = m.tiles.content.getChild(m.tiles.itemSelected).id
    if id = "settings"
        Navigate({ action: "push", screen: "SettingsScreen", params: { userInfo: m.userInfo, name: m.listName } })
    else
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: id } })
    end if
end sub
