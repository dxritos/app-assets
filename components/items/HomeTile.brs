
sub OnContent()
    c = m.top.itemContent
    m.base = c.HDPosterUrl
    m.top.findNode("bg").uri = TileUri()
    icon = m.top.findNode("icon")
    icon.uri = c.SDPosterUrl
    icon.visible = (c.SDPosterUrl <> "")
    m.top.findNode("title").text = c.title
    m.top.findNode("desc").text = c.description
end sub

' Card mais baixo (com a fileira de baixo): usa a arte recortada com cantos arredondados
function TileUri() as String
    if m.base = invalid then return ""
    if m.top.height > 0 and m.top.height < 460 then return m.base.Replace(".png", "_s.png")
    return m.base
end function

sub Layout()
    h = m.top.height
    if h <= 0 then return
    m.top.findNode("bg").height = h - 24
    ' carrega a arte no tamanho do card (a original tem 752px e pesa na memória de imagens da Roku)
    m.top.findNode("bg").loadHeight = h - 24
    m.top.findNode("bg").uri = TileUri()
    m.top.findNode("frame").height = h
    if h < 460 then m.top.findNode("frame").uri = "pkg:/images/tile_ring_s.png" else m.top.findNode("frame").uri = "pkg:/images/tile_ring.png"
    m.top.findNode("title").translation = [48, h - 142]
    m.top.findNode("desc").translation = [48, h - 88]
end sub

sub OnFocus()
    if m.obs <> true
        m.global.observeField("focusArea", "OnFocus")
        m.obs = true
    end if
    f = m.top.focusPercent
    if m.global.focusArea = "home_cw" then f = 0
    m.top.findNode("frame").opacity = f
end sub
