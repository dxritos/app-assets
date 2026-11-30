
sub OnContent()
    c = m.top.itemContent
    m.top.findNode("bg").uri = c.HDPosterUrl
    icon = m.top.findNode("icon")
    icon.uri = c.SDPosterUrl
    icon.visible = (c.SDPosterUrl <> "")
    m.top.findNode("title").text = c.title
    m.top.findNode("desc").text = c.description
end sub

sub OnFocus()
    f = m.top.focusPercent
    m.top.findNode("frame").opacity = f
end sub
