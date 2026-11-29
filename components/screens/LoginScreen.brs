sub init()
    m.fields = m.top.findNode("fields")
    m.err = m.top.findNode("err")
    m.tabXt = m.top.findNode("tabXt")
    m.tabM3u = m.top.findNode("tabM3u")
    m.tabXtLbl = m.top.findNode("tabXtLbl")
    m.tabM3uLbl = m.top.findNode("tabM3uLbl")
    m.tabRing = m.top.findNode("tabRing")
    m.mode = "xtream"
    m.area = "fields"
    m.vals = { url: "", dns: "", user: "", pass: "" }
    m.fields.observeField("itemSelected", "OnSelect")
    BuildFields()
    UpdateTabs()
end sub

sub OnParams()
    pf = m.top.params.prefill
    if type(pf) = "roAssociativeArray"
        m.mode = pf.mode
        for each k in ["url", "dns", "user", "pass"]
            if pf[k] <> invalid then m.vals[k] = pf[k]
        end for
        BuildFields()
        UpdateTabs()
    end if
end sub

sub OnActive()
    if m.top.active then FocusArea(m.area)
end sub

sub OnError()
    m.err.text = m.top.error
end sub

sub FocusArea(a as String)
    m.area = a
    if a = "tabs" then m.top.setFocus(true) else m.fields.setFocus(true)
    UpdateTabs()
end sub

sub UpdateTabs()
    on = "0x7C5CFFFF"
    off = "0x0B0F1AFF"
    if m.mode = "xtream"
        m.tabXt.color = on : m.tabM3u.color = off
        m.tabXtLbl.color = "0xFFFFFFFF" : m.tabM3uLbl.color = "0x8A93A6FF"
        m.tabRing.translation = [1102, 272]
    else
        m.tabM3u.color = on : m.tabXt.color = off
        m.tabM3uLbl.color = "0xFFFFFFFF" : m.tabXtLbl.color = "0x8A93A6FF"
        m.tabRing.translation = [1406, 272]
    end if
    m.tabRing.visible = (m.area = "tabs")
end sub

sub BuildFields()
    root = CreateObject("roSGNode", "ContentNode")
    if m.mode = "m3u"
        AddField(root, "url", "URL da lista M3U", "", "http://exemplo.com/lista.m3u")
    else
        AddField(root, "dns", "DNS / Servidor", "", "http://servidor.com:8080")
        AddField(root, "user", "Usuário", "", "seu usuário")
        AddField(root, "pass", "Senha", "secret", "sua senha")
    end if
    AddField(root, "submit", "", "button", "")
    m.fields.content = root
end sub

sub AddField(root as Object, key as String, label as String, typ as String, ph as String)
    n = root.CreateChild("ContentNode")
    n.id = key
    n.title = label
    n.shortDescriptionLine1 = typ
    n.shortDescriptionLine2 = ph
    if key = "submit" then n.description = "ENTRAR" else n.description = m.vals[key]
end sub

sub OnSelect()
    n = m.fields.content.getChild(m.fields.itemSelected)
    if n.id = "submit" then Submit() else OpenKeyboard(n)
end sub

sub OpenKeyboard(n as Object)
    kb = CreateObject("roSGNode", "StandardKeyboardDialog")
    kb.title = n.title
    kb.text = m.vals[n.id]
    kb.buttons = ["OK", "Cancelar"]
    if n.id = "pass" and kb.hasField("textEditBox") and kb.textEditBox <> invalid
        kb.textEditBox.secureMode = true
    end if
    kb.observeField("buttonSelected", "OnKbButton")
    kb.observeField("wasClosed", "OnKbClosed")
    m.editKey = n.id
    m.editIndex = m.fields.itemFocused
    m.kb = kb
    m.top.getScene().dialog = kb
end sub

sub OnKbButton()
    if m.kb.buttonSelected = 0
        m.vals[m.editKey] = m.kb.text.Trim()
        BuildFields()
        m.fields.jumpToItem = m.editIndex
    end if
    m.kb.close = true
end sub

sub OnKbClosed()
    m.kb = invalid
    m.fields.setFocus(true)
end sub

sub Submit()
    if m.mode = "m3u"
        if m.vals.url = ""
            m.err.text = "Informe a URL da lista M3U."
            return
        end if
        c = { mode: "m3u", url: NormalizeUrl(m.vals.url, false) }
    else
        if m.vals.dns = "" or m.vals.user = "" or m.vals.pass = ""
            m.err.text = "Preencha DNS, usuário e senha."
            return
        end if
        c = { mode: "xtream", dns: NormalizeUrl(m.vals.dns, true), user: m.vals.user, pass: m.vals.pass }
    end if
    m.err.text = ""
    Navigate({ action: "login", creds: c })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if m.area = "fields" and key = "up"
        FocusArea("tabs")
        return true
    end if
    if m.area = "tabs"
        if key = "left" or key = "right"
            if m.mode = "xtream" then m.mode = "m3u" else m.mode = "xtream"
            m.err.text = ""
            BuildFields()
            UpdateTabs()
            return true
        else if key = "down" or key = "OK"
            FocusArea("fields")
            return true
        end if
    end if
    return false
end function
