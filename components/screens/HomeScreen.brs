sub init()
    m.tiles = m.top.findNode("tiles")
    m.clock = m.top.findNode("clock")
    m.date = m.top.findNode("date")
    m.timer = m.top.findNode("clockTimer")
    m.timer.observeField("fire", "UpdateClock")
    m.timer.control = "start"
    UpdateClock()

    root = CreateObject("roSGNode", "ContentNode")
    AddTile(root, "live", "TV ao Vivo", "Canais em tempo real")
    AddTile(root, "vod", "Filmes", "Catálogo sob demanda")
    AddTile(root, "series", "Séries", "Temporadas e episódios")
    AddTile(root, "settings", "Configurações", "Conta, listas e mais")
    m.tiles.content = root
    m.tiles.observeField("itemSelected", "OnSelect")
    m.area = "tiles"
    m.rows = []
    m.rowSel = 0
end sub

sub AddTile(root as Object, id as String, title as String, desc as String)
    n = root.CreateChild("ContentNode")
    n.id = id
    n.title = title
    n.description = desc
    img = id
    n.HDPosterUrl = "pkg:/images/hcard_" + img + ".png"
    ' cards com arte própria não levam o ícone pequeno
    hasArt = true
    if not hasArt then n.SDPosterUrl = "pkg:/images/hico_" + img + ".png"
end sub

sub UpdateClock()
    m.clock.text = ClockText()
    if m.listName <> invalid then UpdateGreeting()
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
    months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
    m.date.text = days[dt.GetDayOfWeek()] + ", " + dt.GetDayOfMonth().ToStr() + " " + months[dt.GetMonth() - 1]
    ' ajusta o selo à largura do conteúdo
    rect = m.top.findNode("clockRow").boundingRect()
    pill = m.top.findNode("clockPill")
    if rect.width > 0
        pill.width = rect.width + 56
        pill.translation = [1814 + 28 - pill.width, 56]
    end if
end sub

sub OnParams()
    ui = m.top.params.userInfo
    if type(ui) <> "roAssociativeArray" then ui = {}
    m.userInfo = ui
    m.listName = S(m.top.params.name)
    UpdateGreeting()
    UpdateExpiry()
end sub

' "Acesso aos canais expira em X dias" quando faltam 7 dias ou menos
sub UpdateExpiry()
    exp = S(m.userInfo.exp).ToInt()
    eb = m.top.findNode("expBox")
    if exp <= 0
        eb.visible = false
        return
    end if
    days = Int((exp - CreateObject("roDateTime").AsSeconds()) / 86400)
    if days < 0 or days > 7
        eb.visible = false
        return
    end if
    if days = 0
        t = "Acesso aos canais expira hoje"
    else if days = 1
        t = "Acesso aos canais expira amanhã"
    else
        t = "Acesso aos canais expira em " + days.ToStr() + " dias"
    end if
    lbl = m.top.findNode("expLbl")
    lbl.text = t
    bw = lbl.boundingRect().width + 62
    m.top.findNode("expBg").width = bw
    ' fica logo abaixo do relógio (não disputa espaço com a fileira)
    eb.translation = [1842 - bw, 148]
    eb.visible = true
end sub

sub UpdateGreeting()
    dt = CreateObject("roDateTime")
    dt.ToLocalTime()
    h = dt.GetHours()
    g = "Boa noite!"
    if h >= 5 and h < 12 then g = "Bom dia!"
    if h >= 12 and h < 18 then g = "Boa tarde!"
    m.top.findNode("greet").text = g
end sub

sub OnActive()
    if m.top.active
        if m.resObs <> true
            m.resObs = true
            m.global.observeField("resVer", "OnResVer")
        end if
        CheckListChanges()
        m.global.resolveNow = true
        BuildRows()
        if m.area = "row" and m.rows.Count() > 0
            if m.rowSel >= m.rows.Count() then m.rowSel = m.rows.Count() - 1
            FocusRow(m.rowSel, false)
        else
            SetTiles()
        end if
    end if
end sub

' Títulos de outras listas achados / sugestões prontas: redesenha mantendo a fileira em foco
sub OnResVer()
    if not m.top.active then return
    keepId = ""
    if m.area = "row" and m.rowSel < m.rows.Count() then keepId = m.rows[m.rowSel].id
    BuildRows()
    if m.area = "row"
        idx = -1
        for i = 0 to m.rows.Count() - 1
            if m.rows[i].id = keepId then idx = i
        end for
        if idx < 0 then SetTiles() else FocusRow(idx, false)
    end if
end sub

' ================= Fileiras =================
' wide = 320x180 (continuar assistindo) · tall = pôster 180x274
function RowSpec(kind as String) as Object
    if kind = "wide" then return { w: 320, h: 180, gap: 28, vis: 5, height: 324 }
    return { w: 196, h: 299, gap: 28, vis: 8, height: 410 }
end function

sub BuildRows()
    if m.rowState = invalid then m.rowState = {}
    ' guarda a posição de cada fileira (para voltar no mesmo card)
    if m.rows <> invalid
        for each r in m.rows
            m.rowState[r.id] = { sel: r.sel, off: r.off }
        end for
    end if
    m.rows = []
    cur = ListId()
    hid = HomeData("hid", "tmp:/hid_" + cur + ".json")
    m.hid = hid
    rr = ResolvedRecent()
    if GetPref("show_cw", "1") = "1"
        items = []
        for each r in rr.ok
            if not HiddenItem(r.k, r.c) then items.Push(r)
        end for
        AddRow("cw", "Continuar assistindo", "wide", items)
    end if
    ' novos episódios das séries favoritas
    news = LoadEpNew()
    if news.Count() > 0
        items = []
        for each c in LoadFavs("series")
            f = c.Split(Chr(1))
            if f.Count() > 5 and news[f[5]] <> invalid and not HiddenItem("series", c) then items.Push({ k: "series", c: c, isNew: true })
        end for
        AddRow("eps", "Novos episódios", "tall", items)
    end if
    sug = HomeData("rows", "tmp:/home_" + cur + ".json")
    if type(sug) = "roAssociativeArray"
        for each pr in [["novos", "Adicionados recentemente"], ["melhores", "Mais bem avaliados"]]
            items = []
            if type(sug[pr[0]]) = "roArray"
                for each c in sug[pr[0]]
                    k = "vod"
                    f = c.Split(Chr(1))
                    if f.Count() > 4 and f[4] = "series" then k = "series"
                    if not ParentalHide() or not IsAdultName(c) then items.Push({ k: k, c: c })
                end for
            end if
            if items.Count() >= 5 then AddRow(pr[0], pr[1], "tall", items)
        end for
    end if
    ' salvos em outras listas que esta não tem
    miss = []
    seen = {}
    for each r in rr.miss
        if r.k <> "live" and seen[NormT(S(r.t))] <> true
            seen[NormT(S(r.t))] = true
            miss.Push({ k: r.k, c: r.c, t: S(r.t), img: S(r.img), miss: true, from: "recent" })
        end if
    end for
    for each kind in ["vod", "series"]
        for each c in MissingIn("fav_" + kind, kind)
            t = TitleOf(c)
            if seen[NormT(t)] <> true
                seen[NormT(t)] = true
                miss.Push({ k: kind, c: c, t: t, miss: true, from: "fav" })
            end if
        end for
    end for
    AddRow("miss", "Indisponíveis nesta lista", "tall", miss)
    LayoutRows()
end sub

' Item de categoria adulta ou bloqueada (nunca vai para o histórico da Home)
function HiddenItem(kind as String, c as String) as Boolean
    if IsAdultName(c) then return true
    f = c.Split(Chr(1))
    if f.Count() < 7 then return false
    h = m.hid[kind]
    return type(h) = "roAssociativeArray" and h[f[6]] = true
end function

sub AddRow(id as String, title as String, kind as String, items as Object)
    if items.Count() = 0 then return
    st = m.rowState[id]
    sel = 0 : off = 0
    if st <> invalid
        sel = st.sel : off = st.off
        if sel >= items.Count() then sel = items.Count() - 1
        if off > sel then off = sel
    end if
    m.rows.Push({ id: id, title: title, kind: kind, items: items, sel: sel, off: off })
end sub

sub LayoutRows()
    has = m.rows.Count() > 0
    g = m.top.findNode("rows")
    g.removeChildrenIndex(g.getChildCount(), 0)
    ' com fileiras, os cards de cima ficam mais baixos e o título sobe
    if has
        m.top.findNode("greet").translation = [80, 158]
        m.top.findNode("greetSub").translation = [80, 232]
        m.tiles.translation = [80, 300]
        m.tiles.itemSize = [400, 350]
    else
        m.top.findNode("greet").translation = [80, 200]
        m.top.findNode("greetSub").translation = [80, 280]
        m.tiles.translation = [80, 410]
        m.tiles.itemSize = [400, 460]
        m.area = "tiles"
    end if
    y = 690
    for each r in m.rows
        sp = RowSpec(r.kind)
        r.y = y
        rg = g.createChild("Group")
        rg.translation = [80, y]
        lbl = rg.createChild("Label")
        lbl.text = r.title
        lbl.color = "0xFFFFFFFF"
        lbl.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 26)
        if r.id = "miss"
            sub2 = rg.createChild("Label")
            sub2.text = "Você salvou em outra lista e esta não tem"
            sub2.color = "0x8A90A2FF"
            sub2.font = MkFont("pkg:/fonts/Inter-Regular.otf", 20)
            sub2.translation = [lbl.boundingRect().width + 20, 6]
        end if
        cards = rg.createChild("Group")
        cards.translation = [0, 48]
        r.cards = cards
        DrawRow(r, false)
        y = y + sp.height
    end for
end sub

sub DrawRow(r as Object, focused as Boolean)
    g = r.cards
    g.removeChildrenIndex(g.getChildCount(), 0)
    sp = RowSpec(r.kind)
    if r.sel < r.off then r.off = r.sel
    if r.sel >= r.off + sp.vis then r.off = r.sel - sp.vis + 1
    ' desenha um a mais, cortado na borda: mostra que tem mais para o lado
    for i = 0 to sp.vis
        idx = r.off + i
        if idx >= r.items.Count() then exit for
        x = i * (sp.w + sp.gap)
        f = focused and idx = r.sel
        if r.kind = "wide" then DrawWide(g, r.items[idx], x, f) else DrawTall(g, r.items[idx], x, f, sp)
    end for
end sub

sub DrawTall(g as Object, it as Object, x as Integer, focused as Boolean, sp as Object)
    f = it.c.Split(Chr(1))
    while f.Count() < 6
        f.Push("")
    end while
    img = f[1]
    if it.img <> invalid and it.img <> "" then img = it.img
    bg = g.createChild("Rectangle")
    bg.translation = [x, 0] : bg.width = sp.w : bg.height = sp.h : bg.color = "0x1A1D27FF"
    p = g.createChild("Poster")
    p.translation = [x, 0] : p.width = sp.w : p.height = sp.h : p.uri = img
    p.loadWidth = sp.w : p.loadHeight = sp.h : p.loadDisplayMode = "scaleToZoom"
    p.failedBitmapUri = "pkg:/images/placeholder.png" : p.loadingBitmapUri = "pkg:/images/placeholder.png"
    if it.miss = true
        sh = g.createChild("Rectangle")
        sh.translation = [x, 0] : sh.width = sp.w : sh.height = sp.h : sh.color = "0x0A0B10B3"
        tb = g.createChild("Poster")
        tb.uri = "pkg:/images/tag_dark.9.png" : tb.translation = [x + 10, sp.h - 44] : tb.width = sp.w - 20 : tb.height = 32
        tl = g.createChild("Label")
        tl.translation = [x + 10, sp.h - 44] : tl.width = sp.w - 20 : tl.height = 32 : tl.horizAlign = "center" : tl.vertAlign = "center"
        tl.text = "Não está nesta lista" : tl.color = "0xD8DCE6FF" : tl.font = MkFont("pkg:/fonts/Inter-Regular.otf", 16)
    end if
    mk = g.createChild("Poster")
    mk.uri = "pkg:/images/poster_mask.png" : mk.translation = [x, 0] : mk.width = sp.w : mk.height = sp.h
    if it.isNew = true
        nb = g.createChild("Poster")
        nb.uri = "pkg:/images/new_badge.png" : nb.translation = [x + 10, 10] : nb.width = 116 : nb.height = 34
        nl = g.createChild("Label")
        nl.translation = [x + 10, 10] : nl.width = 116 : nl.height = 34 : nl.horizAlign = "center" : nl.vertAlign = "center"
        nl.text = "NOVO EP." : nl.color = "0xFFFFFFFF" : nl.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 17)
    end if
    if focused
        rg = g.createChild("Poster")
        rg.uri = "pkg:/images/poster_ring.png" : rg.translation = [x, 0] : rg.width = sp.w : rg.height = sp.h
    end if
    t = g.createChild("Label")
    t.translation = [x, sp.h + 12] : t.width = sp.w : t.text = CleanTitle(f[0]) : t.maxLines = 1
    if focused then t.color = "0xFFFFFFFF" else t.color = "0xA9AFBDFF"
    t.font = MkFont("pkg:/fonts/Inter-Regular.otf", 19)
end sub

' Tira "(2020)" e afins do fim do título (fica mais limpo no card)
function CleanTitle(t as String) as String
    rx = CreateObject("roRegex", "\s*\(\d{4}\)\s*$", "")
    return rx.Replace(t, "")
end function

sub DrawWide(g as Object, r as Object, x as Integer, focused as Boolean)
    bg = g.createChild("Poster")
    bg.translation = [x, 0] : bg.width = 320 : bg.height = 180 : bg.uri = "pkg:/images/cw_bg.9.png"
    img = g.createChild("Poster")
    img.translation = [x, 0] : img.width = 320 : img.height = 180 : img.uri = S(r.img)
    img.loadWidth = 320 : img.loadHeight = 180
    if r.k = "live"
        img.loadDisplayMode = "scaleToFit"
        img.translation = [x + 60, 30] : img.width = 200 : img.height = 120
    else
        img.loadDisplayMode = "scaleToZoom"
    end if
    sub2 = ""
    tag = ""
    if r.k = "live"
        tag = "AO VIVO"
        sub2 = "Canal ao vivo"
    else
        if r.k = "vod" then tag = "Filme" else tag = S(r.e)
        ri = LoadResumeInfo(S(r.u), S(r.tk))
        if ri.pos > 0 and ri.dur > 0
            pct = ri.pos / ri.dur
            tr = g.createChild("Rectangle")
            tr.translation = [x + 14, 164] : tr.width = 292 : tr.height = 5 : tr.color = "0xFFFFFF40"
            fl = g.createChild("Rectangle")
            fl.translation = [x + 14, 164] : fl.width = Int(292 * pct) : fl.height = 5 : fl.color = "0xE5484DFF"
            left = Int((ri.dur - ri.pos + 30) / 60)
            if left >= 60 then sub2 = "Restam " + Int(left / 60).ToStr() + "h " + TwoDigits(left mod 60) + "min" else sub2 = "Restam " + left.ToStr() + " min"
        else if r.k = "series"
            sub2 = "Próximo episódio"
        else
            sub2 = "Assistir de novo"
        end if
    end if
    mk = g.createChild("Poster")
    mk.translation = [x, 0] : mk.width = 320 : mk.height = 180 : mk.uri = "pkg:/images/cw_mask.png"
    if tag <> ""
        tb = g.createChild("Poster")
        tw = 24 + Len(tag) * 11
        tb.translation = [x + 12, 12] : tb.width = tw : tb.height = 30
        if r.k = "live" then tb.uri = "pkg:/images/tag_live.9.png" else tb.uri = "pkg:/images/tag_dark.9.png"
        tl = g.createChild("Label")
        tl.translation = [x + 12, 12] : tl.width = tw : tl.height = 30 : tl.horizAlign = "center" : tl.vertAlign = "center"
        tl.text = tag : tl.color = "0xFFFFFFFF" : tl.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 16)
    end if
    if focused
        rg = g.createChild("Poster")
        rg.translation = [x, 0] : rg.width = 320 : rg.height = 180 : rg.uri = "pkg:/images/cw_ring.png"
    end if
    t = g.createChild("Label")
    t.translation = [x, 192] : t.width = 320 : t.text = S(r.t)
    if focused then t.color = "0xFFFFFFFF" else t.color = "0xD8DCE6FF"
    t.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 22)
    s2 = g.createChild("Label")
    s2.translation = [x, 224] : s2.width = 320 : s2.text = sub2 : s2.color = "0x8A90A2FF"
    s2.font = MkFont("pkg:/fonts/Inter-Regular.otf", 19)
end sub

function MkFont(uri as String, size as Integer) as Object
    f = CreateObject("roSGNode", "Font")
    f.uri = uri
    f.size = size
    return f
end function

' ---------- foco e rolagem ----------
sub SetTiles()
    if m.area = "row" and m.rowSel < m.rows.Count() then DrawRow(m.rows[m.rowSel], false)
    m.area = "tiles"
    m.global.focusArea = "tiles"
    m.tiles.setFocus(true)
    ScrollTo(0)
    m.top.findNode("hints").visible = false
    m.top.findNode("botFade").visible = false
end sub

sub FocusRow(i as Integer, animate = true as Boolean)
    if m.area = "row" and m.rowSel <> i and m.rowSel < m.rows.Count() then DrawRow(m.rows[m.rowSel], false)
    m.area = "row"
    m.rowSel = i
    m.global.focusArea = "home_cw"
    m.top.setFocus(true)
    r = m.rows[i]
    DrawRow(r, true)
    ' a fileira em foco fica logo abaixo do topo
    ScrollTo(-(r.y - 212), animate)
    h = [{ k: "ok", t: "Abrir" }]
    if r.id = "cw" or r.id = "miss" then h.Push({ k: "star", t: "Remover" })
    h.Push({ k: "back", t: "Início" })
    m.top.findNode("hints").hints = h
    m.top.findNode("hints").visible = true
    m.top.findNode("botFade").visible = true
end sub

sub ScrollTo(y as Integer, animate = true as Boolean)
    pg = m.top.findNode("page")
    op = 0.0
    if y < 0 then op = 1.0
    if not animate
        pg.translation = [0, y]
        m.top.findNode("topBar").opacity = op
        m.top.findNode("topFade").opacity = op
        return
    end if
    a = m.top.findNode("pageAnim")
    a.control = "stop"
    m.top.findNode("pageInterp").keyValue = [pg.translation, [0, y]]
    cur = m.top.findNode("topBar").opacity
    m.top.findNode("topInterp").keyValue = [cur, op]
    m.top.findNode("topInterp2").keyValue = [cur, op]
    a.control = "start"
end sub

' ---------- abrir ----------
sub OpenItem()
    r = m.rows[m.rowSel]
    it = r.items[r.sel]
    if r.kind = "wide"
        OpenCw(it)
        return
    end if
    if it.miss = true
        AskMissing(it)
        return
    end if
    f = it.c.Split(Chr(1))
    while f.Count() < 6
        f.Push("")
    end while
    if it.k = "series"
        Navigate({ action: "push", screen: "EpisodesScreen", params: { seriesId: f[5], title: f[0], poster: f[1], compact: it.c } })
    else
        list = BuildNodesFrom([it.c], "vod")
        Navigate({ action: "push", screen: "DetailsScreen", params: { item: list.getChild(0) } })
    end if
end sub

sub OpenCw(r as Object)
    if r.k = "live"
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: "live", playCompact: r.c } })
    else if r.k = "vod"
        list = BuildNodesFrom([r.c], "vod")
        Navigate({ action: "push", screen: "PlayerScreen", params: { list: list, index: 0, startAt: -1, cw: { kind: "vod", compact: r.c } } })
    else
        f = r.c.Split(Chr(1))
        while f.Count() < 6
            f.Push("")
        end while
        Navigate({ action: "push", screen: "EpisodesScreen", params: { seriesId: f[5], title: f[0], poster: f[1], compact: r.c, autoplay: true } })
    end if
end sub

' ---------- remover (✱) ----------
sub AskMissing(it as Object)
    d = CreateObject("roSGNode", "StandardMessageDialog")
    d.title = CleanTitle(TitleOf(it.c))
    d.message = ["Este título está salvo de outra lista e não existe na lista aberta.", "Para assistir, abra a lista em que você salvou."]
    d.buttons = ["Fechar", "Remover"]
    d.observeField("buttonSelected", "OnMissingBtn")
    m.dlgItem = it
    m.dlg = d
    m.top.getScene().dialog = d
end sub

sub OnMissingBtn()
    doRemove = (m.dlg.buttonSelected = 1)
    m.dlg.close = true
    m.top.setFocus(true)
    if doRemove then RemoveItem(m.dlgItem)
end sub

sub RemoveItem(it as Object)
    if it.miss = true
        if it.from = "fav" then ToggleFav(it.k, it.c) else RemoveRecent(it.k, it.t)
    else
        RemoveRecent(it.k, S(it.t))
        RemoveCw(it.k, it.c)
    end if
    keep = m.rowSel
    BuildRows()
    if m.rows.Count() = 0
        SetTiles()
    else
        if keep >= m.rows.Count() then keep = m.rows.Count() - 1
        FocusRow(keep, false)
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if m.area = "tiles" and key = "down" and m.rows <> invalid and m.rows.Count() > 0
        FocusRow(0)
        return true
    end if
    if m.area = "row"
        r = m.rows[m.rowSel]
        if key = "up"
            if m.rowSel = 0 then SetTiles() else FocusRow(m.rowSel - 1)
        else if key = "down"
            if m.rowSel < m.rows.Count() - 1 then FocusRow(m.rowSel + 1)
        else if key = "back"
            SetTiles()
        else if key = "left"
            if r.sel > 0 then r.sel = r.sel - 1 : DrawRow(r, true)
        else if key = "right"
            if r.sel < r.items.Count() - 1 then r.sel = r.sel + 1 : DrawRow(r, true)
        else if key = "OK"
            OpenItem()
        else if key = "options" and (r.id = "cw" or r.id = "miss")
            RemoveItem(r.items[r.sel])
        end if
        return true
    end if
    return false
end function

sub OnSelect()
    id = m.tiles.content.getChild(m.tiles.itemSelected).id
    if id = "settings"
        Navigate({ action: "push", screen: "SettingsScreen", params: { userInfo: m.userInfo, name: m.listName } })
    else
        Navigate({ action: "push", screen: "ContentScreen", params: { kind: id } })
    end if
end sub

' ---------- Lista editada no celular/painel: recarrega sozinha ----------
' Ao voltar para a Home (no máximo 1 vez por minuto) confere se a lista aberta mudou.
sub CheckListChanges()
    if m.firstShown <> true
        m.firstShown = true
        m.listClock = CreateObject("roTimespan")
        return
    end if
    if m.listClock.TotalSeconds() < 60 or m.listTask <> invalid then return
    m.listClock.Mark()
    m.listTask = RunTask({ cmd: "device", mac: GetDeviceMac(), key: GetDeviceKey() }, "OnListsChecked")
end sub

sub OnListsChecked(ev as Object)
    r = ev.getData()
    m.listTask = invalid
    if not r.ok or not m.top.active then return
    c = m.global.creds
    if c = invalid or c.id = invalid then return
    last = LoadLastPlaylistData()
    for each p in r.data
        if S(p.id) = S(c.id)
            changed = (last = invalid) or S(p.updatedAt) <> S(last.updatedAt)
            if changed and last <> invalid
                SaveLastPlaylistData(p)
                Navigate({ action: "login", creds: PlaylistToCreds(p) })
            end if
            return
        end if
    end for
end sub
