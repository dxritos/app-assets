sub OnContent()
    c = m.top.itemContent
    m.top.findNode("name").text = c.title
    m.top.findNode("meta").text = c.description
    icon = m.top.findNode("icon")
    lbl = m.top.findNode("iconLbl")
    if c.shortDescriptionLine1 = "m3u"
        icon.color = "0x14303FFF" : lbl.color = "0x57C1FFFF" : lbl.text = "M3U"
    else
        icon.color = "0x261F45FF" : lbl.color = "0xB39DFFFF" : lbl.text = "XT"
    end if
end sub

sub OnFocus()
    f = m.top.focusPercent > 0.5
    if f
        m.top.findNode("bg").color = "0x7C5CFFFF"
        m.top.findNode("meta").color = "0xE6E0FFFF"
    else
        m.top.findNode("bg").color = "0x111214FF"
        m.top.findNode("meta").color = "0x9C9C9DFF"
    end if
end sub
