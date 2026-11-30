sub init()
    m.global.observeField("focusArea", "Paint")
end sub

' Estados: normal | selecionada (barra lateral + fundo sutil) | com foco (fundo roxo sólido)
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
        nameLbl.width = 254
    else
        icon.visible = false
        nameLbl.translation = [26, 0]
        nameLbl.width = 280
    end if
    Paint()
end sub

sub Paint()
    c = m.top.itemContent
    if c = invalid then return
    cursor = m.top.focusPercent > 0.5
    focused = cursor and (m.global.focusArea = "cats")
    selected = (c.shortDescriptionLine1 = "sel")
    bg = m.top.findNode("bg")
    nameLbl = m.top.findNode("name")
    countLbl = m.top.findNode("count")
    m.top.findNode("bar").visible = selected and not focused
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
