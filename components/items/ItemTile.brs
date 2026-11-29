sub init()
    m.frame = m.top.findNode("frame")
    m.bg = m.top.findNode("bg")
    m.img = m.top.findNode("img")
    m.title = m.top.findNode("title")
end sub

sub Layout()
    w = m.top.width
    h = m.top.height
    if w = 0 or h = 0 then return
    m.top.scaleRotateCenter = [w / 2, h / 2]
    if h >= 300
        ' Pôster (filmes / séries)
        ph = h - 55
        m.bg.width = w : m.bg.height = ph
        m.img.width = w : m.img.height = ph
        m.img.translation = [0, 0]
        m.img.loadDisplayMode = "scaleToZoom"
        m.frame.translation = [-4, -4] : m.frame.width = w + 8 : m.frame.height = ph + 8
        m.title.translation = [0, ph + 8]
    else
        ' Logo de canal
        ph = h - 60
        m.bg.width = w : m.bg.height = ph
        m.img.width = w - 60 : m.img.height = ph - 40
        m.img.translation = [30, 20]
        m.img.loadDisplayMode = "scaleToFit"
        m.frame.translation = [-4, -4] : m.frame.width = w + 8 : m.frame.height = ph + 8
        m.title.translation = [0, ph + 8]
    end if
    m.title.width = w
    m.title.height = 52
end sub

sub OnContent()
    c = m.top.itemContent
    m.img.uri = c.HDPosterUrl
    m.title.text = c.title
end sub

sub OnFocus()
    f = m.top.focusPercent
    m.frame.opacity = f
    s = 1 + 0.04 * f
    m.top.scale = [s, s]
    if f > 0.5 then m.title.color = "0xFFFFFFFF" else m.title.color = "0xB8C0D4FF"
end sub
