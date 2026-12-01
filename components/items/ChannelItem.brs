sub init()
    m.global.observeField("focusArea", "Paint")
end sub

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
    isFav = Instr(1, flags, "fav") > 0
    isBad = Instr(1, flags, "bad") > 0
    m.top.findNode("fav").visible = isFav
    badIc = m.top.findNode("bad")
    badIc.visible = isBad
    if isFav then badIc.translation = [490, 28] else badIc.translation = [530, 28]
    ' sem ícones, o nome usa o espaço deles
    w = 366
    if isFav then w = w - 46
    if isBad then w = w - 40
    m.top.findNode("name").width = w
    m.top.findNode("playing").visible = Instr(1, flags, "play") > 0
    cursor = m.top.focusPercent > 0.5
    f = cursor and (m.global.focusArea = "items")
    if f
        m.top.findNode("bg").uri = "pkg:/images/card_focus_580.png"
        m.top.findNode("name").color = "0xFFFFFFFF"
        m.top.findNode("num").color = "0xE6E0FFFF"
        m.top.findNode("logoBg").opacity = 1.6
    else if cursor
        m.top.findNode("bg").uri = "pkg:/images/card_cursor_580.png"
        m.top.findNode("name").color = "0xFFFFFFFF"
        m.top.findNode("num").color = "0x9C9FB0FF"
        m.top.findNode("logoBg").opacity = 1.0
    else
        m.top.findNode("bg").uri = "pkg:/images/card_card_580.png"
        m.top.findNode("name").color = "0xE4E7EEFF"
        m.top.findNode("num").color = "0x6A6F7CFF"
        m.top.findNode("logoBg").opacity = 1.0
    end if
end sub
