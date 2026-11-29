sub init()
    m.lbl = m.top.findNode("lbl")
    m.box = m.top.findNode("box")
    m.frame = m.top.findNode("frame")
    m.val = m.top.findNode("val")
end sub

sub OnContent()
    c = m.top.itemContent
    m.isButton = (c.shortDescriptionLine1 = "button")
    if m.isButton
        m.lbl.visible = false
        m.box.translation = [0, 24]
        m.box.height = 80
        m.frame.translation = [-4, 20]
        m.frame.height = 88
        m.frame.width = 628
        m.val.translation = [0, 24]
        m.val.width = 620
        m.val.height = 80
        m.val.horizAlign = "center"
        m.val.text = c.description
        m.val.color = "0xFFFFFFFF"
    else
        m.lbl.text = c.title
        v = c.description
        if v = ""
            m.val.text = c.shortDescriptionLine2
            m.val.color = "0x5D6680FF"
        else
            if c.shortDescriptionLine1 = "secret" then v = String(Len(v), "•")
            m.val.text = v
            m.val.color = "0xFFFFFFFF"
        end if
    end if
    OnFocus()
end sub

sub OnFocus()
    f = m.top.focusPercent > 0.5
    if m.isButton = true
        m.frame.color = "0xFFFFFFFF"
        m.frame.visible = f
        if f then m.box.color = "0x8F73FFFF" else m.box.color = "0x7C5CFFFF"
    else
        m.frame.visible = f
        if f then m.box.color = "0x232C44FF" else m.box.color = "0x1C2438FF"
    end if
end sub
