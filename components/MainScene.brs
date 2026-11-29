' Gerencia a pilha de telas e o login.
sub init()
    m.screens = m.top.findNode("screens")
    m.loading = m.top.findNode("loading")
    m.spinner = m.top.findNode("spinner")
    m.spinner.poster.uri = "pkg:/images/spinner.png"
    m.stack = []
    m.global.addField("creds", "assocarray", false)
    m.global.addField("m3u", "node", false)

    creds = LoadCreds()
    if creds = invalid
        Push("LoginScreen", {})
    else
        DoLogin(creds)
    end if
end sub

sub DoLogin(creds as Object)
    ShowLoading(true)
    m.pendingCreds = creds
    m.loginTask = CreateObject("roSGNode", "ApiTask")
    m.loginTask.request = { cmd: "login", creds: creds }
    m.loginTask.observeField("response", "OnLoginResponse")
    m.loginTask.control = "RUN"
end sub

sub OnLoginResponse(ev as Object)
    res = ev.getData()
    task = ev.getRoSGNode()
    ShowLoading(false)
    c = m.pendingCreds
    if res.ok
        SaveCreds(c)
        m.global.creds = c
        if c.mode = "m3u"
            m.global.m3u = task.content
            ResetTo("ContentScreen", { kind: "m3u" })
        else
            ResetTo("HomeScreen", { userInfo: res.data })
        end if
    else
        if m.stack.Count() = 0 or m.stack.Peek().subtype() <> "LoginScreen"
            ResetTo("LoginScreen", { prefill: c })
        end if
        m.stack.Peek().error = res.error
    end if
end sub

sub ShowLoading(show as Boolean)
    m.loading.visible = show
    if show then m.spinner.control = "start" else m.spinner.control = "stop"
end sub

sub Push(name as String, params as Object)
    if m.stack.Count() > 0
        prev = m.stack.Peek()
        prev.active = false
        prev.visible = false
    end if
    scr = CreateObject("roSGNode", name)
    scr.observeField("navigate", "OnNavigate")
    m.screens.appendChild(scr)
    m.stack.Push(scr)
    scr.params = params
    scr.active = true
end sub

sub Pop()
    scr = m.stack.Pop()
    scr.active = false
    m.screens.removeChild(scr)
    top = m.stack.Peek()
    top.visible = true
    top.active = true
end sub

sub ResetTo(name as String, params as Object)
    for each scr in m.stack
        scr.active = false
    end for
    m.screens.removeChildrenIndex(m.screens.getChildCount(), 0)
    m.stack = []
    Push(name, params)
end sub

sub OnNavigate(ev as Object)
    nav = ev.getData()
    if nav.action = "push"
        Push(nav.screen, nav.params)
    else if nav.action = "back"
        if m.stack.Count() > 1 then Pop()
    else if nav.action = "login"
        DoLogin(nav.creds)
    else if nav.action = "logout"
        ClearCreds()
        m.global.creds = {}
        m.global.m3u = CreateObject("roSGNode", "ContentNode")
        ResetTo("LoginScreen", {})
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if m.loading.visible then return true
    if key = "back" and m.stack.Count() > 1
        Pop()
        return true
    end if
    return false
end function
