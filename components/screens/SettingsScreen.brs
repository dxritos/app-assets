sub init()
    m.menu = m.top.findNode("menu")
    m.menu.observeField("itemFocused", "ShowPanel")
    m.menu.observeField("itemSelected", "OnSelect")
    m.top.findNode("hints").hints = [{ k: "ud", t: "Escolher" }, { k: "ok", t: "Confirmar" }, { k: "back", t: "Voltar" }]
end sub

sub OnParams()
    m.ui = m.top.params.userInfo
    if type(m.ui) <> "roAssociativeArray" then m.ui = {}
    m.listName = S(m.top.params.name)
    BuildMenu()
end sub

sub OnActive()
    if m.top.active
        m.global.focusArea = "cats"
        m.menu.setFocus(true)
    end if
end sub

sub BuildMenu()
    m.items = [
        { id: "account", t: "Minha conta" },
        { id: "device", t: "Este aparelho" },
        { id: "lists", t: "Trocar de lista" },
        { id: "autoopen", t: "Abrir última lista" },
        { id: "favs", t: "Limpar favoritos" },
        { id: "resume", t: "Limpar histórico" },
        { id: "about", t: "Sobre o PlayTV" }
    ]
    root = CreateObject("roSGNode", "ContentNode")
    for each it in m.items
        n = root.CreateChild("ContentNode")
        n.title = it.t
        if it.id = "autoopen" then n.description = OnOff(GetPref("autoopen", "1") = "1")
    end for
    focused = m.menu.itemFocused
    m.menu.content = root
    if focused > 0 then m.menu.jumpToItem = focused
    ShowPanel()
end sub

function OnOff(v as Boolean) as String
    if v then return "Sim"
    return "Não"
end function

sub ShowPanel()
    i = m.menu.itemFocused
    if i < 0 or i >= m.items.Count() then return
    id = m.items[i].id
    c = m.global.creds
    if c = invalid then c = {}
    rows = []
    desc = ""
    action = ""
    qr = false
    if id = "account"
        desc = "Dados da lista que está aberta agora."
        tipo = "Lista M3U"
        if c.mode = "xtream" then tipo = "Xtream Codes"
        rows.Push(["Lista", m.listName])
        rows.Push(["Tipo", tipo])
        if c.mode = "xtream"
            rows.Push(["Servidor", HostOnly(S(c.dns))])
            rows.Push(["Usuário", S(c.user)])
        else
            rows.Push(["Endereço", HostOnly(S(c.url))])
        end if
        exp = "Ilimitado"
        if S(m.ui.exp).ToInt() > 0
            dt = CreateObject("roDateTime")
            dt.FromSeconds(S(m.ui.exp).ToInt())
            dt.ToLocalTime()
            exp = TwoDigits(dt.GetDayOfMonth()) + "/" + TwoDigits(dt.GetMonth()) + "/" + dt.GetYear().ToStr()
        end if
        if c.mode = "xtream"
            rows.Push(["Vencimento", exp])
            if S(m.ui.maxCon) <> "" then rows.Push(["Conexões", S(m.ui.maxCon)])
        end if
    else if id = "device"
        desc = "Use estes dados em playtv.farias.app.br para gerenciar as listas pelo celular."
        k = GetDeviceKey()
        rows.Push(["Endereço MAC", GetDeviceMac()])
        rows.Push(["Senha", Left(k, 3) + " " + Mid(k, 4)])
        rows.Push(["Site", "playtv.farias.app.br"])
        qr = true
    else if id = "lists"
        desc = "Volta para a tela inicial com todas as listas cadastradas neste aparelho."
        action = "Ir para minhas listas"
    else if id = "autoopen"
        on = GetPref("autoopen", "1") = "1"
        desc = "Quando ligado, o app abre direto a última lista usada ao iniciar."
        rows.Push(["Situação atual", OnOff(on)])
        if on then action = "Desligar" else action = "Ligar"
    else if id = "favs"
        desc = "Remove os canais, filmes e séries favoritados desta lista."
        action = "Limpar favoritos"
    else if id = "resume"
        desc = "Apaga o continuar assistindo: posições salvas de filmes e episódios."
        action = "Limpar histórico"
    else if id = "about"
        desc = "Player IPTV para Roku. Listas gerenciadas pelo celular."
        info = CreateObject("roAppInfo")
        di = CreateObject("roDeviceInfo")
        rows.Push(["Versão", info.GetVersion()])
        rows.Push(["Aparelho", di.GetModelDisplayName()])
        rows.Push(["Site", "playtv.farias.app.br"])
    end if
    m.top.findNode("pTitle").text = m.items[i].t
    m.top.findNode("pDesc").text = desc
    m.top.findNode("qrBox").visible = qr
    DrawRows(rows)
    a = m.top.findNode("action")
    a.visible = action <> ""
    m.top.findNode("actionLbl").text = action + "   (OK)"
end sub

function HostOnly(u as String) as String
    i = Instr(1, u, "://")
    if i > 0 then u = Mid(u, i + 3)
    j = Instr(1, u, "/")
    if j > 0 then u = Left(u, j - 1)
    return u
end function

sub DrawRows(rows as Object)
    g = m.top.findNode("rows")
    g.removeChildrenIndex(g.getChildCount(), 0)
    y = 0
    for each r in rows
        k = g.createChild("Label")
        k.translation = [0, y]
        k.text = UCase(r[0])
        k.color = "0x6A6F7CFF"
        f1 = CreateObject("roSGNode", "Font") : f1.uri = "pkg:/fonts/Inter-Bold.otf" : f1.size = 20
        k.font = f1
        v = g.createChild("Label")
        v.translation = [0, y + 30]
        v.width = 740
        v.text = r[1]
        v.color = "0xFFFFFFFF"
        f2 = CreateObject("roSGNode", "Font") : f2.uri = "pkg:/fonts/Inter-Bold.otf" : f2.size = 34
        v.font = f2
        y = y + 96
    end for
end sub

sub OnSelect()
    id = m.items[m.menu.itemSelected].id
    if id = "lists"
        Navigate({ action: "root" })
    else if id = "autoopen"
        if GetPref("autoopen", "1") = "1" then SetPref("autoopen", "0") else SetPref("autoopen", "1")
        BuildMenu()
    else if id = "favs"
        Confirm("Limpar favoritos?", "Os favoritos desta lista serão removidos.", "favs")
    else if id = "resume"
        Confirm("Limpar histórico?", "As posições de filmes e episódios serão apagadas.", "resume")
    end if
end sub

sub Confirm(title as String, msg as String, what as String)
    d = CreateObject("roSGNode", "StandardMessageDialog")
    d.title = title
    d.message = [msg]
    d.buttons = ["Limpar", "Cancelar"]
    d.observeField("buttonSelected", "OnConfirm")
    m.confirmWhat = what
    m.dialog = d
    m.top.getScene().dialog = d
end sub

sub OnConfirm()
    ok = (m.dialog.buttonSelected = 0)
    m.dialog.close = true
    if ok
        if m.confirmWhat = "favs" then ClearFavs()
        if m.confirmWhat = "resume" then ClearResume()
        m.top.findNode("pDesc").text = "Pronto! Dados apagados."
    end if
    m.menu.setFocus(true)
end sub
