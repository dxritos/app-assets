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
    n.HDPosterUrl = "pkg:/images/tile_" + img + ".png"
    n.SDPosterUrl = "pkg:/images/ic_" + img + ".png"
end sub

sub UpdateClock()
    m.clock.text = ClockText()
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
    user = S(ui.username)
    if user = "" then m.top.findNode("greet").text = "Olá!" else m.top.findNode("greet").text = "Olá, " + user + "!"
    listName = S(m.top.params.name)
    exp = "Ilimitado"
    if S(ui.exp).ToInt() > 0
        dt = CreateObject("roDateTime")
        dt.FromSeconds(S(ui.exp).ToInt())
        dt.ToLocalTime()
        exp = TwoDigits(dt.GetDayOfMonth()) + "/" + TwoDigits(dt.GetMonth()) + "/" + dt.GetYear().ToStr()
    end if
    txt = "Lista: " + listName + "     Conta: " + user + "     Vencimento: " + exp
    if S(ui.maxCon) <> "" then txt = txt + "     Conexões: " + S(ui.maxCon)
    m.top.findNode("account").text = txt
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
