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
    if id = "settings" then n.SDPosterUrl = "pkg:/images/hico_" + img + ".png"
end sub

sub UpdateClock()
    m.clock.text = ClockText()
    if m.listName <> invalid then UpdateGreeting()
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    days = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
    m.date.text = days[dt.GetDayOfWeek()] + ", " + TwoDigits(dt.GetDayOfMonth()) + "/" + TwoDigits(dt.GetMonth()) + "/" + dt.GetYear().ToStr()
end sub

sub OnParams()
    ui = m.top.params.userInfo
    if type(ui) <> "roAssociativeArray" then ui = {}
    m.userInfo = ui
    m.listName = S(m.top.params.name)
    UpdateGreeting()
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
    if m.top.active then m.tiles.setFocus(true)
end sub

sub OnSelect()
    id = m.tiles.content.getChild(m.tiles.itemSelected).id
    if id = "settings"
        Navigate({ action: "push", screen: "SettingsScreen", params: { userInfo: m.userInfo, name: m.listName } })
    else
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: id } })
    end if
end sub
