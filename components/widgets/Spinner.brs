sub OnControl()
    a = m.top.findNode("spin")
    if m.top.control = "start" then a.control = "start" else a.control = "stop"
end sub

sub OnSize()
    s = m.top.size
    img = m.top.findNode("img")
    img.width = s : img.height = s
    img.scaleRotateCenter = [s / 2, s / 2]
end sub
