sub OnContent()
    c = m.top.itemContent
    if c = invalid then return
    c.observeField("shortDescriptionLine1", "Paint")
    m.top.findNode("num").text = c.TitleSeason
    m.top.findNode("logo").uri = c.HDPosterUrl
    m.top.findNode("name").text = c.title
    Paint()
end sub

' shortDescriptionLine1 do item: "fav", "play", "fav,play"
sub Paint()
    c = m.top.itemContent
    if c = invalid then return
    flags = c.shortDescriptionLine1
    m.top.findNode("fav").visible = Instr(1, flags, "fav") > 0
    m.top.findNode("playing").visible = Instr(1, flags, "play") > 0
    f = m.top.focusPercent > 0.5
    if f
        m.top.findNode("bg").color = "0x7C5CFFFF"
        m.top.findNode("name").color = "0xFFFFFFFF"
        m.top.findNode("num").color = "0xE6E0FFFF"
        m.top.findNode("logoBg").color = "0xFFFFFF26"
    else
        m.top.findNode("bg").color = "0x12141BFF"
        m.top.findNode("name").color = "0xE4E7EEFF"
        m.top.findNode("num").color = "0x6A6F7CFF"
        m.top.findNode("logoBg").color = "0x1D2030FF"
    end if
end sub
