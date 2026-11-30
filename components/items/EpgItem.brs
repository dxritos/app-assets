' shortDescriptionLine1: "past" | "now" | "next"
sub OnContent()
    c = m.top.itemContent
    if c = invalid then return
    m.top.findNode("time").text = c.description
    m.top.findNode("title").text = c.title
    Paint()
end sub

sub Paint()
    c = m.top.itemContent
    if c = invalid then return
    st = c.shortDescriptionLine1
    f = m.top.focusPercent > 0.5
    isNow = (st = "now")
    m.top.findNode("nowBar").visible = isNow and not f
    m.top.findNode("tag").visible = isNow
    m.top.findNode("tagLbl").visible = isNow
    t = m.top.findNode("title")
    tm = m.top.findNode("time")
    if f
        m.top.findNode("bg").color = "0x7C5CFFFF"
        t.color = "0xFFFFFFFF" : tm.color = "0xE6E0FFFF"
    else if isNow
        m.top.findNode("bg").color = "0x1C1E2AFF"
        t.color = "0xFFFFFFFF" : tm.color = "0xFFFFFFFF"
    else if st = "past"
        m.top.findNode("bg").color = "0x00000000"
        t.color = "0x5D6273FF" : tm.color = "0x4A4F5EFF"
    else
        m.top.findNode("bg").color = "0x00000000"
        t.color = "0xD8DCE6FF" : tm.color = "0x9C9FB0FF"
    end if
end sub
