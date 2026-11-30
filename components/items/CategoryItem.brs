sub init()
    m.global.observeField("focusArea", "Paint")
end sub

' Estados: normal | selecionada (barra lateral + fundo sutil) | com foco (fundo roxo sólido)
sub Layout()
    w = m.top.width
    if w <= 0 then return
    m.top.findNode("bg").width = w
    m.top.findNode("box").width = w
    m.top.findNode("sep").width = w - 32
    m.top.findNode("count").translation = [w - 200, 0]
    m.top.findNode("count").width = 180
    OnContent()
end sub

function FocusArea() as String
    c = m.top.itemContent
    if c <> invalid
        p = c.getParent()
        if p <> invalid and p.shortDescriptionLine2 <> "" then return p.shortDescriptionLine2
    end if
    return "cats"
end function

sub OnContent()
    c = m.top.itemContent
    if c = invalid then return
    c.observeField("shortDescriptionLine1", "Paint")
    m.top.findNode("name").text = c.title
    m.top.findNode("count").text = c.description
    icon = m.top.findNode("icon")
    nameLbl = m.top.findNode("name")
    if c.HDPosterUrl <> ""
        icon.uri = c.HDPosterUrl
        icon.visible = true
        nameLbl.translation = [72, 0]
    else
        icon.visible = false
        nameLbl.translation = [26, 0]
    end if
    w = m.top.width
    if w <= 0 then w = 412
    countW = 44
    if Len(c.description) > 3 then countW = 92
    if Len(c.description) > 5 then countW = 180
    if c.description = "" then countW = 0
    nameLbl.width = w - nameLbl.translation[0] - countW - 22
    Paint()
end sub

sub Paint()
    c = m.top.itemContent
    if c = invalid then return
    isBox = (c.releaseDate = "search")
    m.top.findNode("sep").visible = (FocusArea() = "cats") and not isBox
    sbox = m.top.findNode("box")
    sbox.visible = isBox
    cursor = m.top.focusPercent > 0.5
    focused = cursor and (m.global.focusArea = FocusArea())
    selected = (c.shortDescriptionLine1 = "sel")
    bg = m.top.findNode("bg")
    nameLbl = m.top.findNode("name")
    countLbl = m.top.findNode("count")
    m.top.findNode("bar").visible = selected and not focused
    if isBox
        bg.color = "0x00000000"
        if focused then sbox.uri = "pkg:/images/search_box_on.png" else sbox.uri = "pkg:/images/search_box.png"
        if focused or c.title.Left(1) = Chr(34) then nameLbl.color = "0xFFFFFFFF" else nameLbl.color = "0x8A90A2FF"
        countLbl.color = "0x6A6F7CFF"
        m.top.findNode("bar").visible = false
        return
    end if
    if focused
        bg.color = "0x7C5CFFFF"
        nameLbl.color = "0xFFFFFFFF"
        countLbl.color = "0xE6E0FFFF"
    else if selected or cursor
        bg.color = "0x1C1E2AFF"
        nameLbl.color = "0xFFFFFFFF"
        countLbl.color = "0x9C9FB0FF"
    else
        bg.color = "0x00000000"
        nameLbl.color = "0xC9CED9FF"
        countLbl.color = "0x6A6F7CFF"
    end if
end sub
