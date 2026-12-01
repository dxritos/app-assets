' Grade de programação. A busca do guia é feita por canal (só os visíveis) e guardada em memória.
sub init()
    m.ROWS = 5
    m.ROWH = 96
    m.GAP = 10
    m.TLX = 340        ' início da linha do tempo dentro de "rows"
    m.TLW = 1500       ' largura de 2 h
    m.WIN = 7200
    m.data = {}
    m.tasks = {}
    m.rowsG = m.top.findNode("rows")
    m.top.findNode("pvTimer").observeField("fire", "OnPvTimer")
    m.top.findNode("tick").observeField("fire", "Draw")
    m.top.findNode("gHints").hints = [{ k: "ud", t: "Canais" }, { k: "lr", t: "Horários" }, { k: "ok", t: "Assistir" }, { k: "red", t: "Lembrar" }, { k: "back", t: "Voltar" }]
end sub

sub OnOpen()
    if not m.top.open
        m.top.findNode("tick").control = "stop"
        return
    end if
    m.list = m.top.channels
    m.n = 0
    if m.list <> invalid then m.n = m.list.getChildCount()
    m.row = m.top.startIdx
    if m.row < 0 or m.row >= m.n then m.row = 0
    m.top0 = m.row - 1
    nowS = NowSec()
    m.rem = ReminderSet()
    m.winStart = Int(nowS / 1800) * 1800
    m.focusT = nowS
    m.top.findNode("tick").control = "start"
    Draw()
end sub

function NowSec() as Integer
    return CreateObject("roDateTime").AsSeconds()
end function

function ItemAt(i as Integer) as Dynamic
    if m.list = invalid or i < 0 or i >= m.n then return invalid
    return m.list.getChild(i)
end function

' Lista de programas do canal i: array, "loading" ou "none"
function ProgsOf(i as Integer) as Dynamic
    it = ItemAt(i)
    if it = invalid then return "none"
    key = it.id
    if key = "" or it.shortDescriptionLine2 <> "live" then return "none"
    v = m.data[key]
    if v = invalid
        m.data[key] = "loading"
        t = RunTask({ cmd: "epg", streamId: key, seq: i }, "OnEpg")
        m.tasks[key] = t
        return "loading"
    end if
    return v
end function

sub OnEpg(ev as Object)
    r = ev.getData()
    it = ItemAt(r.seq)
    if it = invalid then return
    if r.ok then m.data[it.id] = r.data else m.data[it.id] = "none"
    m.tasks.Delete(it.id)
    if r.seq >= m.top0 and r.seq < m.top0 + m.ROWS then Draw()
end sub

' Programa em foco na linha atual (índice ou -1)
function FocusIdx(p as Dynamic) as Integer
    if type(p) <> "roArray" then return -1
    for i = 0 to p.Count() - 1
        if p[i].s <= m.focusT and m.focusT < p[i].e then return i
    end for
    ' sem programa exato: o primeiro que começa depois
    for i = 0 to p.Count() - 1
        if p[i].s > m.focusT then return i
    end for
    return p.Count() - 1
end function

function Hm(t as Integer) as String
    d = CreateObject("roDateTime")
    d.FromSeconds(t)
    d.ToLocalTime()
    return TwoDigits(d.GetHours()) + ":" + TwoDigits(d.GetMinutes())
end function

function XOf(t as Integer) as Integer
    return m.TLX + Int((t - m.winStart) * m.TLW / m.WIN)
end function

sub Draw()
    if m.n = 0 then return
    if m.row < m.top0 then m.top0 = m.row
    if m.row >= m.top0 + m.ROWS then m.top0 = m.row - m.ROWS + 1
    if m.top0 > m.n - m.ROWS then m.top0 = m.n - m.ROWS
    if m.top0 < 0 then m.top0 = 0
    ' horários
    tg = m.top.findNode("times")
    tg.removeChildrenIndex(tg.getChildCount(), 0)
    for k = 0 to 3
        x = Int(k * m.TLW / 4)
        ln = tg.createChild("Rectangle") : ln.translation = [x, 0] : ln.width = 1 : ln.height = 44 : ln.color = "0x262935FF"
        lb = tg.createChild("Label") : lb.translation = [x + 12, 6] : lb.text = Hm(m.winStart + k * 1800) : lb.color = "0x8A90A2FF"
        lb.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 22)
    end for
    ' linha do "agora"
    nowS = NowSec()
    nl = m.top.findNode("nowLine")
    if nowS >= m.winStart and nowS < m.winStart + m.WIN
        nl.translation = [40 + XOf(nowS) - 1, 436]
        nl.visible = true
    else
        nl.visible = false
    end if
    ' linhas
    m.rowsG.removeChildrenIndex(m.rowsG.getChildCount(), 0)
    for r = 0 to m.ROWS - 1
        i = m.top0 + r
        if i >= m.n then exit for
        DrawRow(i, r * (m.ROWH + m.GAP))
    end for
    ' pré-carrega as próximas linhas
    for i = m.top0 + m.ROWS to m.top0 + m.ROWS + 2
        if i < m.n then ProgsOf(i)
    end for
    DrawInfo()
end sub

function MkFont(uri as String, size as Integer) as Object
    f = CreateObject("roSGNode", "Font")
    f.uri = uri
    f.size = size
    return f
end function

sub Cell(x as Integer, y as Integer, w as Integer, img as String, title as String, sub2 as String, faded as Boolean)
    if w < 24 then return
    bg = m.rowsG.createChild("Poster")
    bg.uri = "pkg:/images/" + img + ".9.png"
    bg.translation = [x, y] : bg.width = w : bg.height = m.ROWH
    if w < 70 then return
    t = m.rowsG.createChild("Label")
    t.translation = [x + 18, y + 16] : t.width = w - 30 : t.text = title
    if faded then t.color = "0x8A90A2FF" else t.color = "0xE6E8EEFF"
    t.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 24)
    if sub2 <> ""
        s2 = m.rowsG.createChild("Label")
        s2.translation = [x + 18, y + 52] : s2.width = w - 30 : s2.text = sub2
        if img = "eg_sel" then s2.color = "0xE9E4FFFF" else s2.color = "0x8A90A2FF"
        s2.font = MkFont("pkg:/fonts/Inter-Regular.otf", 20)
    end if
end sub

sub DrawRow(i as Integer, y as Integer)
    it = ItemAt(i)
    ' canal
    Cell(0, y, 330, "eg_ch", "", "", false)
    num = m.rowsG.createChild("Label")
    num.translation = [18, y] : num.height = m.ROWH : num.vertAlign = "center" : num.width = 44
    num.text = it.TitleSeason : num.color = "0x6A6F7CFF" : num.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 20)
    lg = m.rowsG.createChild("Poster")
    lg.translation = [66, y + 18] : lg.width = 96 : lg.height = 60 : lg.uri = "pkg:/images/logo_bg.png"
    lo = m.rowsG.createChild("Poster")
    lo.translation = [72, y + 22] : lo.width = 84 : lo.height = 52 : lo.loadDisplayMode = "scaleToFit"
    lo.loadWidth = 168 : lo.loadHeight = 104 : lo.uri = it.HDPosterUrl
    nm = m.rowsG.createChild("Label")
    nm.translation = [176, y] : nm.height = m.ROWH : nm.vertAlign = "center" : nm.width = 140 : nm.wrap = true : nm.maxLines = 2
    nm.text = it.title : nm.color = "0xE6E8EEFF" : nm.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 20)
    ' programas
    p = ProgsOf(i)
    focused = (i = m.row)
    winEnd = m.winStart + m.WIN
    if type(p) <> "roArray"
        msg = "Sem informação"
        if p = "loading" then msg = "Carregando..."
        img = "eg_cell"
        if focused then img = "eg_sel"
        Cell(m.TLX, y, m.TLW, img, msg, "", not focused)
        return
    end if
    fi = -1
    if focused then fi = FocusIdx(p)
    nowS = NowSec()
    for k = 0 to p.Count() - 1
        pr = p[k]
        if pr.e > m.winStart and pr.s < winEnd
            ts = pr.s : te = pr.e
            if ts < m.winStart then ts = m.winStart
            if te > winEnd then te = winEnd
            x1 = XOf(ts) : x2 = XOf(te)
            if ts > m.winStart then x1 = x1 + 4
            img = "eg_cell"
            if pr.s <= nowS and nowS < pr.e then img = "eg_now"
            if k = fi then img = "eg_sel"
            Cell(x1, y, x2 - x1 - 4, img, pr.t, Hm(pr.s), pr.e <= nowS and k <> fi)
            if m.rem[ReminderKey(it.id, pr.s)] = true and x2 - x1 > 80
                bell = m.rowsG.createChild("Poster")
                bell.uri = "pkg:/images/ic_bell.png" : bell.width = 28 : bell.height = 28
                bell.translation = [x2 - 44, y + 12]
            end if
        end if
    end for
end sub

sub DrawInfo()
    it = ItemAt(m.row)
    if it = invalid then return
    p = ProgsOf(m.row)
    fi = FocusIdx(p)
    title = it.title : meta = "Canal " + it.TitleSeason : desc = ""
    if fi >= 0
        pr = p[fi]
        title = pr.t
        meta = it.title + "  ·  " + Hm(pr.s) + " – " + Hm(pr.e)
        nowS = NowSec()
        if pr.s <= nowS and nowS < pr.e then meta = meta + "  ·  começou há " + Int((nowS - pr.s) / 60).ToStr() + " min"
        if pr.s > nowS then meta = meta + "  ·  começa em " + Int((pr.s - nowS) / 60).ToStr() + " min"
        if m.rem[ReminderKey(it.id, pr.s)] = true then meta = meta + "  ·  lembrete ativado"
        desc = pr.d
    else if p = "loading"
        meta = meta + "  ·  carregando a programação..."
    else
        meta = meta + "  ·  sem programação disponível"
    end if
    m.top.findNode("gTitle").text = title
    m.top.findNode("gMeta").text = meta
    m.top.findNode("gDesc").text = desc
end sub

sub MoveRow(d as Integer)
    nr = m.row + d
    if nr < 0 or nr >= m.n then return
    m.row = nr
    Draw()
    t = m.top.findNode("pvTimer")
    t.control = "stop"
    t.control = "start"
end sub

sub OnPvTimer()
    m.top.preview = m.row
end sub

sub MoveTime(d as Integer)
    p = ProgsOf(m.row)
    if type(p) = "roArray" and p.Count() > 0
        ni = FocusIdx(p) + d
        if ni >= 0 and ni < p.Count()
            st = p[ni].s
            if st < m.winStart then m.winStart = Int(st / 1800) * 1800
            while st >= m.winStart + m.WIN - 900
                m.winStart = m.winStart + 1800
            end while
            m.focusT = st
            if m.focusT < m.winStart then m.focusT = m.winStart
            Draw()
            return
        end if
    end if
    ' sem guia (ou fim da lista): anda a janela de 30 em 30 min
    m.winStart = m.winStart + d * 1800
    m.focusT = m.winStart
    Draw()
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "up"
        MoveRow(-1)
    else if key = "down"
        MoveRow(1)
    else if key = "left"
        MoveTime(-1)
    else if key = "right"
        MoveTime(1)
    else if key = "OK"
        m.top.play = m.row
    else if key = "back"
        m.top.closed = true
    else if LCase(key) = "blue"
        m.top.closed = true
    else if LCase(key) = "red"
        RemindFocused()
    else
        return false
    end if
    return true
end function

' Tecla vermelha: lembrete do programa em foco (só programas que ainda vão começar)
sub RemindFocused()
    it = ItemAt(m.row)
    p = ProgsOf(m.row)
    fi = FocusIdx(p)
    if it = invalid or fi < 0 then return
    pr = p[fi]
    if pr.s <= NowSec()
        m.top.findNode("gMeta").text = "Este programa já começou. Escolha um que ainda vai passar."
        return
    end if
    on = ToggleReminder({ k: ReminderKey(it.id, pr.s), s: pr.s, e: pr.e, t: pr.t, ch: it.title, c: it.description })
    m.rem = ReminderSet()
    Draw()
    if on then m.top.findNode("gMeta").text = "Lembrete ativado: avisamos quando " + Chr(34) + pr.t + Chr(34) + " começar." else m.top.findNode("gMeta").text = "Lembrete removido."
end sub
