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

' Modo cards: a lista pai tem releaseDate = unidade (ex.: "canais"); usado nas categorias das seções
function CardUnit() as String
    c = m.top.itemContent
    if c = invalid then return ""
    p = c.getParent()
    if p = invalid then return ""
    return p.releaseDate
end function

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
    if c.hasField("epRight") then c.observeField("epRight", "OnContent")
    if CardUnit() <> ""
        LayoutCard(c)
        Paint()
        return
    end if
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

sub LayoutCard(c as Object)
    w = m.top.width
    if w <= 0 then w = 412
    unit = CardUnit()
    isBox = (c.releaseDate = "search")
    nameLbl = m.top.findNode("name")
    sub2 = m.top.findNode("sub")
    icon = m.top.findNode("icon")
    m.top.findNode("count").visible = false
    m.top.findNode("sep").visible = false
    m.top.findNode("bar").visible = false
    m.top.findNode("bg").visible = false
    nameLbl.text = c.title
    x = 22
    if unit = "menu" or unit = "opt" or unit = "ep" then c.HDPosterUrl = c.HDPosterUrl
    if c.HDPosterUrl <> "" and unit <> "ep"
        icon.uri = c.HDPosterUrl
        icon.visible = true
        x = 70
    else
        icon.visible = false
    end if
    f = CreateObject("roSGNode", "Font")
    if isBox
        icon.translation = [18, 22]
        icon.width = 32 : icon.height = 32
        nameLbl.translation = [64, 8]
        nameLbl.height = 60
        f.uri = "pkg:/fonts/Inter-Regular.otf" : f.size = 26
        sub2.visible = false
        m.top.findNode("card").visible = false
        sbox = m.top.findNode("box")
        sbox.translation = [0, 8] : sbox.height = 60 : sbox.width = w
    else
        icon.translation = [22, 20]
        icon.width = 36 : icon.height = 36
        f.uri = "pkg:/fonts/Poppins-SemiBold.ttf" : f.size = 25
        n = c.description
        cnt = m.top.findNode("count")
        if unit = "opt"
            ' opção de configuração: valor alinhado à direita
            cnt.visible = true
            cnt.text = n
            cnt.translation = [w - 300, 0]
            cnt.width = 276
            cnt.height = m.top.height
            n = ""
        end if
        if n = ""
            ' sem contagem (ex.: categorias Xtream): nome centralizado
            nameLbl.translation = [x, 0]
            nameLbl.height = 76
            sub2.visible = false
        else
            nameLbl.translation = [x, 10]
            nameLbl.height = 32
            sub2.visible = true
            sub2.translation = [x, 42]
            sub2.width = w - x - 20
            if n = "1"
                singular = { canais: "canal", filmes: "filme", "séries": "série" }
                u1 = singular[unit]
                if u1 = invalid then u1 = unit
                sub2.text = "1 " + u1
            else
                sub2.text = n + " " + unit
            end if
        end if
        m.top.findNode("card").visible = true
        m.top.findNode("card").width = w
        h = m.top.height
        if h <= 0 then h = 76
        m.top.findNode("card").height = h
        if h <> 76
            if nameLbl.height = 76 then nameLbl.height = h
        end if
    end if
    nameLbl.font = f
    nameLbl.vertAlign = "center"
    nameLbl.width = w - nameLbl.translation[0] - 20
    LayoutEpisode(c, w)
end sub

' Episódios: ✓ nos vistos, "Restam X min" + barra nos começados, duração nos demais
sub LayoutEpisode(c as Object, w as Integer)
    chk = m.top.findNode("epChk")
    bar = m.top.findNode("epProg")
    chk.visible = false
    bar.visible = false
    if CardUnit() <> "ep" or FocusArea() <> "episodes" then return
    if not c.hasField("epRight") then return
    h = m.top.height
    if h <= 0 then h = 64
    cnt = m.top.findNode("count")
    cnt.visible = c.epRight <> ""
    cnt.text = c.epRight
    cnt.horizAlign = "right"
    cnt.height = h
    rightPad = 24
    if c.epState = "w"
        chk.visible = true
        chk.translation = [w - 54, Int((h - 30) / 2)]
        rightPad = 70
    end if
    cnt.width = 320
    cnt.translation = [w - 320 - rightPad, 0]
    m.top.findNode("name").width = w - m.top.findNode("name").translation[0] - 360
    if c.epState = "p" and c.epPct > 0
        bar.visible = true
        bar.translation = [14, h - 7]
        bar.width = Int((w - 28) * c.epPct)
    end if
end sub

sub PaintCard(c as Object)
    isBox = (c.releaseDate = "search")
    cursor = m.top.focusPercent > 0.5
    focused = cursor and (m.global.focusArea = FocusArea())
    selected = (c.shortDescriptionLine1 = "sel")
    nameLbl = m.top.findNode("name")
    sub2 = m.top.findNode("sub")
    if isBox
        m.top.findNode("box").visible = true
        if focused then m.top.findNode("box").uri = "pkg:/images/search_box_cat_on.png" else m.top.findNode("box").uri = "pkg:/images/search_box_cat.png"
        if focused or c.title.Left(1) = Chr(34) then nameLbl.color = "0xFFFFFFFF" else nameLbl.color = "0x8A90A2FF"
        return
    end if
    m.top.findNode("box").visible = false
    card = m.top.findNode("card")
    w = Int(m.top.width)
    suf = ""
    if w = 320 or w = 1380 or w = 440 or w = 1220 or w = 488 then suf = "_" + w.ToStr()
    if suf <> ""
        if focused then card.uri = "pkg:/images/card_focus" + suf + ".png" else if selected then card.uri = "pkg:/images/card_sel" + suf + ".png" else card.uri = "pkg:/images/card_card" + suf + ".png"
    end if
    cnt = m.top.findNode("count")
    if focused then cnt.color = "0xE6E0FFFF" else cnt.color = "0x9C9FB0FF"
    if c.hasField("epState")
        if focused then m.top.findNode("epProg").color = "0xFFFFFFFF" else m.top.findNode("epProg").color = "0xFF4D6DFF"
    end if
    if suf <> "" and focused
        nameLbl.color = "0xFFFFFFFF" : sub2.color = "0xE6E0FFFF"
    else if suf <> "" and selected
        nameLbl.color = "0xFFFFFFFF" : sub2.color = "0xB8AEE8FF"
    else if suf <> ""
        nameLbl.color = "0xD8DCE6FF" : sub2.color = "0x7D8396FF"
    else if focused
        card.uri = "pkg:/images/cat_focus.png"
        nameLbl.color = "0xFFFFFFFF" : sub2.color = "0xE6E0FFFF"
    else if selected
        card.uri = "pkg:/images/cat_sel.png"
        nameLbl.color = "0xFFFFFFFF" : sub2.color = "0xB8AEE8FF"
    else if cursor
        card.uri = "pkg:/images/cat_card.png"
        nameLbl.color = "0xFFFFFFFF" : sub2.color = "0x9C9FB0FF"
    else
        card.uri = "pkg:/images/cat_card.png"
        nameLbl.color = "0xD8DCE6FF" : sub2.color = "0x7D8396FF"
    end if
end sub

sub Paint()
    c = m.top.itemContent
    if c = invalid then return
    if CardUnit() <> ""
        PaintCard(c)
        if c.hasField("epState") and c.epState = "w" and not (m.top.focusPercent > 0.5 and m.global.focusArea = FocusArea()) then m.top.findNode("name").color = "0x8A90A2FF"
        return
    end if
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
