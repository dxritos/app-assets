sub init()
    m.top.focusable = true
    m.keys = []
    m.sel = 0
    m.value = ""
    rows = [
        ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"],
        ["n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"],
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", ".", "&"]
    ]
    kw = 100
    gap = 10
    for r = 0 to rows.Count() - 1
        for c = 0 to rows[r].Count() - 1
            m.keys.Push({ t: rows[r][c], v: rows[r][c], r: r, x: c * (kw + gap), w: kw })
        end for
    end for
    ' linha de ações (larguras em "colunas")
    acts = [{ t: "Espaço", v: " ", n: 4 }, { t: "Apagar", v: "<", n: 3 }, { t: "Limpar", v: "clr", n: 3 }, { t: "Ver resultados", v: "done", n: 3 }]
    x = 0
    for each a in acts
        w = a.n * kw + (a.n - 1) * gap
        m.keys.Push({ t: a.t, v: a.v, r: 3, x: x, w: w })
        x = x + w + gap
    end for
    m.top.findNode("hints").hints = [{ k: "ok", t: "Digitar" }, { k: "back", t: "Fechar teclado" }]
    Draw()
end sub

sub OnPreset()
    m.value = m.top.preset
end sub

sub Draw()
    g = m.top.findNode("keys")
    g.removeChildrenIndex(g.getChildCount(), 0)
    for i = 0 to m.keys.Count() - 1
        k = m.keys[i]
        f = (i = m.sel)
        rect = g.createChild("Rectangle")
        rect.translation = [k.x, k.r * 64]
        rect.width = k.w
        rect.height = 56
        if f
            rect.color = "0x7C5CFFFF"
        else if Len(k.v) > 1 or k.v = " " or k.v = "<"
            rect.color = "0x252836FF"
        else
            rect.color = "0x1C1F2BFF"
        end if
        lbl = g.createChild("Label")
        lbl.translation = [k.x, k.r * 64]
        lbl.width = k.w
        lbl.height = 56
        lbl.horizAlign = "center"
        lbl.vertAlign = "center"
        lbl.text = k.t
        lbl.color = "0xFFFFFFFF"
        fnt = CreateObject("roSGNode", "Font")
        if Len(k.v) = 1 and k.v <> " " and k.v <> "<"
            fnt.uri = "pkg:/fonts/Inter-Regular.otf"
            fnt.size = 30
        else
            fnt.uri = "pkg:/fonts/Poppins-SemiBold.ttf"
            fnt.size = 24
        end if
        lbl.font = fnt
    end for
end sub

sub PressKey(v as String)
    if v = "done"
        m.top.done = true
        return
    else if v = "<"
        if Len(m.value) > 0 then m.value = Left(m.value, Len(m.value) - 1)
    else if v = "clr"
        m.value = ""
    else
        if Len(m.value) < 40 then m.value = m.value + v
    end if
    m.top.text = m.value
end sub

function CenterX(i as Integer) as Integer
    return m.keys[i].x + m.keys[i].w / 2
end function

sub MoveRow(dir as Integer)
    cur = m.keys[m.sel]
    target = cur.r + dir
    best = -1
    bestD = 99999
    for i = 0 to m.keys.Count() - 1
        if m.keys[i].r = target
            d = Abs(CenterX(i) - CenterX(m.sel))
            if d < bestD then bestD = d : best = i
        end if
    end for
    if best >= 0
        m.sel = best
        Draw()
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "left"
        if m.sel > 0 and m.keys[m.sel - 1].r = m.keys[m.sel].r then m.sel = m.sel - 1 : Draw()
    else if key = "right"
        if m.sel + 1 < m.keys.Count() and m.keys[m.sel + 1].r = m.keys[m.sel].r then m.sel = m.sel + 1 : Draw()
    else if key = "up"
        if m.keys[m.sel].r = 0 then m.top.done = true else MoveRow(-1)
    else if key = "down"
        MoveRow(1)
    else if key = "OK"
        PressKey(m.keys[m.sel].v)
    else if key = "back"
        m.top.done = true
    else if key = "replay" or key = "backspace"
        PressKey("<")
    else if LCase(Left(key, 4)) = "lit_"
        ' teclado do celular (app Roku) / teclado do computador no simulador
        PressKey(LCase(Mid(key, 5)))
    else
        return false
    end if
    return true
end function
