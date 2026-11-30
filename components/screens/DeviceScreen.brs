' Tela inicial: QR/MAC/senha para gerenciar pelo site + listas cadastradas.
sub init()
    m.lists = m.top.findNode("lists")
    m.status = m.top.findNode("status")
    m.statusDot = m.top.findNode("statusDot")
    m.poll = m.top.findNode("poll")
    m.mac = GetDeviceMac()
    m.key = GetDeviceKey()
    m.top.findNode("mac").text = m.mac
    m.top.findNode("key").text = Left(m.key, 3) + " " + Mid(m.key, 4)
    m.autoOpen = false
    m.signature = ""
    m.lists.observeField("itemSelected", "OnSelect")
    m.poll.observeField("fire", "Fetch")
    ShowEmpty()
end sub

sub OnParams()
    m.autoOpen = (m.top.params.autoOpen = true) and GetPref("autoopen", "1") = "1"
end sub

sub OnActive()
    if m.top.active
        Fetch()
        m.poll.control = "start"
        if m.lists.visible then m.lists.setFocus(true) else m.top.setFocus(true)
    else
        m.poll.control = "stop"
    end if
end sub

sub OnError()
    d = CreateObject("roSGNode", "StandardMessageDialog")
    d.title = "Não foi possível abrir a lista"
    d.message = [m.top.error, "Confira os dados no site e tente novamente."]
    d.buttons = ["OK"]
    d.observeField("buttonSelected", "OnDialogClose")
    m.dialog = d
    m.top.getScene().dialog = d
end sub

sub OnDialogClose()
    m.dialog.close = true
end sub

sub Fetch()
    if m.task <> invalid and m.task.state = "run" then return
    m.task = RunTask({ cmd: "device", mac: m.mac, key: m.key }, "OnDevice")
end sub

sub OnDevice(ev as Object)
    res = ev.getData()
    if not res.ok
        SetStatus(res.error, "0xFF6161FF")
        return
    end if
    m.top.findNode("statusBox").visible = false
    pls = res.data
    sig = FormatJson(pls)
    if sig = m.signature then return
    m.signature = sig
    m.playlists = pls
    if pls.Count() = 0
        ShowEmpty()
        return
    end if
    ShowLists(pls)
    if m.autoOpen
        m.autoOpen = false
        last = LoadLastPlaylist()
        for each p in pls
            if p.id = last then
                Open(p)
                return
            end if
        end for
        if pls.Count() = 1 then Open(pls[0])
    end if
end sub

sub ShowEmpty()
    m.top.findNode("title").text = "Vamos começar"
    m.top.findNode("subtitle").text = "Adicione suas listas pelo celular. Nada de digitar no controle."
    m.top.findNode("steps").visible = true
    m.lists.visible = false
    if m.top.active then m.top.setFocus(true)
end sub

sub ShowLists(pls as Object)
    m.top.findNode("title").text = "Minhas listas"
    m.top.findNode("subtitle").text = "Escolha uma lista para assistir."
    m.top.findNode("steps").visible = false
    focused = m.lists.itemFocused
    root = CreateObject("roSGNode", "ContentNode")
    for each p in pls
        n = root.CreateChild("ContentNode")
        n.title = S(p.name)
        n.shortDescriptionLine1 = S(p.type)
        if p.type = "m3u" then n.description = HostOf(S(p.url)) else n.description = HostOf(S(p.dns)) + "  ·  " + S(p.user)
    end for
    m.lists.content = root
    m.lists.visible = true
    if focused > 0 and focused < pls.Count() then m.lists.jumpToItem = focused
    if m.top.active then m.lists.setFocus(true)
end sub

function HostOf(u as String) as String
    i = Instr(1, u, "://")
    if i > 0 then u = Mid(u, i + 3)
    j = Instr(1, u, "/")
    if j > 0 then u = Left(u, j - 1)
    return u
end function

' Só aparece quando há problema de conexão
sub SetStatus(t as String, color as String)
    m.top.findNode("statusBox").visible = true
    m.status.text = t
    m.statusDot.color = color
end sub

sub OnSelect()
    Open(m.playlists[m.lists.itemSelected])
end sub

sub Open(p as Object)
    SaveLastPlaylistData(p)
    Navigate({ action: "login", creds: PlaylistToCreds(p) })
end sub
