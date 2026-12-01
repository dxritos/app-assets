
sub OnContent()
    c = m.top.itemContent
    m.top.findNode("bg").uri = c.HDPosterUrl
    icon = m.top.findNode("icon")
    icon.uri = c.SDPosterUrl
    icon.visible = (c.SDPosterUrl <> "")
    m.top.findNode("title").text = c.title
    m.top.findNode("desc").text = c.description
end sub

sub Layout()
    h = m.top.height
    if h <= 0 then return
    m.top.findNode("bg").height = h - 24
    m.top.findNode("frame").height = h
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
