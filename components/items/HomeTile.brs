sub init()
    m.top.scaleRotateCenter = [200, 230]
end sub

sub OnContent()
    c = m.top.itemContent
    m.top.findNode("bg").uri = c.HDPosterUrl
    m.top.findNode("icon").uri = c.SDPosterUrl
    m.top.findNode("title").text = c.title
    m.top.findNode("desc").text = c.description
end sub

sub OnFocus()
    f = m.top.focusPercent
    m.top.findNode("frame").opacity = f
    s = 1 + 0.05 * f
    m.top.scale = [s, s]
end sub
