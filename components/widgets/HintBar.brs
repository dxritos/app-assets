sub Build()
    row = m.top.findNode("row")
    row.removeChildrenIndex(row.getChildCount(), 0)
    if m.top.center then row.horizAlignment = "center"
    if m.top.vertical
        row.layoutDirection = "vert"
        row.itemSpacings = [18]
        row.horizAlignment = "left"
    end if
    widths = { ok: 64, lr: 76, ud: 76, star: 52, back: 64, play: 76, ffrew: 84, yellow: 52, blue: 52, green: 52, red: 52 }
    for each h in m.top.hints
        item = row.createChild("LayoutGroup")
        item.layoutDirection = "horiz"
        item.itemSpacings = [14]
        item.vertAlignment = "center"
        icon = item.createChild("Poster")
        icon.uri = "pkg:/images/key_" + h.k + ".png"
        w = widths[h.k]
        if w = invalid then w = 64
        icon.width = w
        icon.height = 40
        lbl = item.createChild("Label")
        lbl.text = h.t
        lbl.color = m.top.textColor
        f = CreateObject("roSGNode", "Font")
        f.uri = "pkg:/fonts/Inter-Regular.otf"
        f.size = m.top.fontSize
        lbl.font = f
    end for
end sub
