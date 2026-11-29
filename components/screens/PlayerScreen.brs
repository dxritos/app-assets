sub init()
    m.video = m.top.findNode("video")
    m.osd = m.top.findNode("osd")
    m.err = m.top.findNode("err")
    m.osdTimer = m.top.findNode("osdTimer")
    m.osdTimer.observeField("fire", "HideOsd")
    m.video.observeField("state", "OnState")
end sub

sub OnParams()
    m.list = m.top.params.list
    m.index = m.top.params.index
    PlayIndex(m.index)
end sub

sub OnActive()
    if m.top.active
        m.video.setFocus(true)
    else
        m.video.control = "stop"
    end if
end sub

function IsZappable() as Boolean
    item = m.list.getChild(m.index)
    if item = invalid or not item.hasField("kind") then return false
    return item.kind = "live" or item.kind = "m3u"
end function

sub PlayIndex(i as Integer)
    item = m.list.getChild(i)
    if item = invalid then return
    m.index = i
    m.err.visible = false
    c = CreateObject("roSGNode", "ContentNode")
    c.title = item.title
    c.url = item.url
    c.streamFormat = item.streamFormat
    c.HDPosterUrl = item.HDPosterUrl
    if IsZappable() then c.live = true
    m.video.control = "stop"
    m.video.content = c
    m.video.control = "play"
    ShowOsd()
end sub

sub ShowOsd()
    item = m.list.getChild(m.index)
    m.top.findNode("num").text = (m.index + 1).ToStr()
    m.top.findNode("chTitle").text = item.title
    if IsZappable()
        m.top.findNode("chSub").text = "▲ ▼ trocar canal     " + (m.index + 1).ToStr() + " de " + m.list.getChildCount().ToStr()
    else
        m.top.findNode("chSub").text = "OK pausar     ◀ ▶ avançar/voltar"
    end if
    m.top.findNode("clock").text = ClockText()
    m.top.findNode("liveBadge").visible = IsZappable()
    m.osd.visible = true
    m.osdTimer.control = "stop"
    m.osdTimer.control = "start"
end sub

sub HideOsd()
    m.osd.visible = false
end sub

sub OnState()
    st = m.video.state
    if st = "error"
        m.err.text = "Não foi possível reproduzir este conteúdo." + Chr(10) + m.video.errorMsg
        m.err.visible = true
    else if st = "playing"
        m.err.visible = false
    else if st = "finished" and not IsZappable()
        Navigate({ action: "back" })
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if IsZappable()
        n = m.list.getChildCount()
        if key = "up" or key = "channelUp"
            PlayIndex((m.index + 1) mod n)
            return true
        else if key = "down" or key = "channelDown"
            PlayIndex((m.index - 1 + n) mod n)
            return true
        else if key = "OK" or key = "info"
            ShowOsd()
            return true
        end if
    else if key = "info"
        ShowOsd()
        return true
    end if
    return false
end function
