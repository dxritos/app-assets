sub init()
    m.global.observeField("focusArea", "OnFocus")
    m.bg = m.top.findNode("bg")
    m.img = m.top.findNode("img")
    m.title = m.top.findNode("title")
    m.card = m.top.findNode("card")
end sub

sub Layout()
    w = m.top.width
    h = m.top.height
    if w = 0 or h = 0 then return
    ph = h - 50
    m.bg.width = w : m.bg.height = ph
    m.img.width = w : m.img.height = ph
    ' decodifica no tamanho exibido (servidores mandam imagens enormes)
    m.img.loadWidth = w : m.img.loadHeight = ph
    m.card.scaleRotateCenter = [w / 2, ph / 2]
    for each id in ["mask", "ring"]
        t = m.top.findNode(id) : t.width = w : t.height = ph
    end for
    m.top.findNode("fav").translation = [w - 46, 10]
    m.title.translation = [0, ph + 10]
    m.title.width = w
end sub

sub OnContent()
    c = m.top.itemContent
    if c = invalid then return
    c.observeField("shortDescriptionLine1", "OnFlags")
    m.img.uri = c.HDPosterUrl
    m.title.text = c.title
    OnFlags()
end sub

sub OnFlags()
    c = m.top.itemContent
    if c = invalid then return
    m.top.findNode("fav").visible = Instr(1, c.shortDescriptionLine1, "fav") > 0
    m.top.findNode("newEp").visible = Instr(1, c.shortDescriptionLine1, "new") > 0
end sub

sub OnFocus()
    f = m.top.focusPercent
    if m.global.focusArea <> "items" then f = 0
    on = f > 0.5
    m.top.findNode("ring").visible = on
    if on then m.title.color = "0xFFFFFFFF" else m.title.color = "0x8E95A6FF"
end sub
