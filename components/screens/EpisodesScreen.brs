sub init()
    m.seasons = m.top.findNode("seasons")
    m.episodes = m.top.findNode("episodes")
    m.status = m.top.findNode("status")
    m.area = "seasons"
    m.seasons.observeField("itemFocused", "OnSeasonFocused")
    m.episodes.observeField("itemSelected", "OnEpisodeSelected")
    UpdateHints()
end sub

sub UpdateHints()
    favText = "Favoritar série"
    if m.compact <> invalid and FavSet("series")[FavIdOf(m.compact)] = true then favText = "Remover dos favoritos"
    m.top.findNode("hints").hints = [{ k: "ok", t: "Assistir" }, { k: "star", t: favText }, { k: "back", t: "Voltar" }]
end sub

function CwInfo() as Dynamic
    if m.top.params.adult = true or m.compact = invalid or m.compact = "" then return invalid
    return { kind: "series", compact: m.compact }
end function

sub OnParams()
    p = m.top.params
    m.top.findNode("title").text = p.title
    m.top.findNode("poster").uri = p.poster
    m.top.findNode("backdrop").uri = p.poster
    m.compact = p.compact
    if p.seriesId <> invalid then MarkSeriesSeen(S(p.seriesId))
    UpdateHints()
    m.task = RunTask({ cmd: "seriesinfo", seriesId: p.seriesId }, "OnInfo")
end sub

sub OnActive()
    if m.top.active
        ' voltou do player: atualiza vistos/restantes e vai para o próximo
        if m.root <> invalid and m.played = true
            m.played = false
            ApplyWatched()
            tgt = NextToWatch()
            if tgt.s = m.seasons.itemFocused then m.episodes.jumpToItem = tgt.e
            UpdateEpHeader()
        end if
        SetArea(m.area)
    end if
end sub

sub SetArea(a as String)
    m.area = a
    m.global.focusArea = a
    if a = "episodes" then m.episodes.setFocus(true) else m.seasons.setFocus(true)
end sub

sub OnInfo(ev as Object)
    res = ev.getData()
    if not res.ok
        m.status.text = res.error
        return
    end if
    d = res.data
    m.top.findNode("plot").text = d.plot
    m.serverBackdrop = (m.top.params.poster <> invalid and m.top.params.poster <> "")
    ' nota e imagem de fundo da série (TMDB)
    m.metaTask = RunTask({ cmd: "meta", kind: "tv", title: m.top.params.title, mac: GetDeviceMac(), key: GetDeviceKey() }, "OnMeta")
    m.info = d
    root = ev.getRoSGNode().content
    m.root = root
    UpdateMeta()
    if root.getChildCount() = 0
        m.status.text = "Nenhum episódio disponível."
        return
    end if
    m.status.visible = false
    root.shortDescriptionLine2 = "seasons"
    root.releaseDate = "ep"
    for each season in root.getChildren(-1, 0)
        season.shortDescriptionLine2 = "episodes"
        season.releaseDate = "ep"
    end for
    m.root = root
    ApplyWatched()
    ' abre na temporada/episódio para continuar
    tgt = NextToWatch()
    root.getChild(tgt.s).shortDescriptionLine1 = "sel"
    m.seasons.content = root
    m.seasons.jumpToItem = tgt.s
    m.episodes.content = root.getChild(tgt.s)
    FillSeason(root.getChild(tgt.s))
    m.episodes.jumpToItem = tgt.e
    if tgt.any then m.area = "episodes"
    if m.top.params.autoplay = true and m.autoplayed <> true
        m.autoplayed = true
        m.played = true
        Navigate({ action: "push", screen: "PlayerScreen", params: { list: root.getChild(tgt.s), index: tgt.e, startAt: -1, cw: CwInfo() } })
    end if
    UpdateEpHeader()
    SetArea(m.area)
end sub

' Marca cada episódio: w = visto, p = começado (com % e tempo restante)
sub ApplyWatched()
    if m.root = invalid then return
    seen = WatchedSet()
    m.seenCount = 0
    sname = S(m.top.params.title)
    if m.compact <> invalid and m.compact <> "" then sname = TitleOf(m.compact)
    useTk = (m.top.params.adult <> true)
    for each season in m.root.getChildren(-1, 0)
        for each ep in season.getChildren(-1, 0)
            if not ep.hasField("epLeft") then ep.addFields({ epState: "", epPct: 0.0, epLeft: "" })
            st = "" : pct = 0.0 : right = ""
            tk = ""
            if useTk and ep.hasField("epNum") then tk = TitleKeyEp(sname, season.id, S(ep.epNum))
            ri = LoadResumeInfo(ep.url, tk)
            if IsWatched(seen, ep.url, tk)
                st = "w"
            else if ri.pos > 0
                st = "p"
                dur = ri.dur
                if dur <= 0 then dur = ep.Length
                if dur > 0
                    pct = ri.pos / dur
                    left = Int((dur - ri.pos + 30) / 60)
                    if left < 1 then left = 1
                    right = "Restam " + left.ToStr() + " min"
                else
                    right = "Continuar de onde parou"
                end if
            end if
            ep.setFields({ epPct: pct, epLeft: right, epState: st })
        end for
    end for
end sub

' Primeiro episódio começado; senão o seguinte ao último visto; senão o primeiro
function NextToWatch() as Object
    seen = WatchedSet()
    lastS = -1 : lastE = -1
    si = 0
    for each season in m.root.getChildren(-1, 0)
        ei = 0
        for each ep in season.getChildren(-1, 0)
            if ep.epState = "p" then return { s: si, e: ei, any: true }
            if ep.epState = "w" then lastS = si : lastE = ei
            ei = ei + 1
        end for
        si = si + 1
    end for
    if lastS < 0 then return { s: 0, e: 0, any: false }
    sn = m.root.getChild(lastS)
    if lastE + 1 < sn.getChildCount() then return { s: lastS, e: lastE + 1, any: true }
    if lastS + 1 < m.root.getChildCount() then return { s: lastS + 1, e: 0, any: true }
    return { s: lastS, e: lastE, any: true }
end function

sub OnSeasonFocused()
    if m.seasons.content = invalid then return
    season = m.seasons.content.getChild(m.seasons.itemFocused)
    if season = invalid then return
    for each x in m.seasons.content.getChildren(-1, 0)
        x.shortDescriptionLine1 = ""
    end for
    season.shortDescriptionLine1 = "sel"
    m.episodes.content = season
    FillSeason(season)
    UpdateEpHeader()
end sub

sub UpdateEpHeader()
    season = m.episodes.content
    if season = invalid then return
    n = season.getChildCount()
    w = 0
    for each ep in season.getChildren(-1, 0)
        if ep.hasField("epState") and ep.epState = "w" then w = w + 1
    end for
    t = "EPISÓDIOS"
    if w > 0 then t = t + "  ·  " + w.ToStr() + " de " + n.ToStr() + " assistidos"
    m.top.findNode("epHeader").text = t
end sub

sub OnEpisodeSelected()
    m.played = true
    Navigate({ action: "push", screen: "PlayerScreen", params: { list: m.episodes.content, index: m.episodes.itemSelected, startAt: -1, cw: CwInfo() } })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "options" and m.compact <> invalid and m.compact <> ""
        ToggleFav("series", m.compact)
        UpdateHints()
        return true
    end if
    if key = "right" and m.seasons.hasFocus() and m.episodes.content <> invalid
        SetArea("episodes")
        return true
    else if key = "left" and m.episodes.hasFocus()
        SetArea("seasons")
        return true
    end if
    return false
end function

' Série: nota, ano/gênero e imagem de fundo do TMDB
sub OnMeta(ev as Object)
    r = ev.getData()
    if not r.ok then return
    t = r.data
    if S(t.backdrop) <> "" then m.top.findNode("backdrop").uri = t.backdrop
    m.tmdb = t
    UpdateMeta()
end sub

sub UpdateMeta()
    parts = []
    t = m.tmdb
    if m.info <> invalid and m.info.year <> "" then parts.Push(m.info.year) else if t <> invalid and S(t.year) <> "" then parts.Push(t.year)
    if m.info <> invalid and m.info.genre <> "" then parts.Push(m.info.genre) else if t <> invalid and S(t.genres) <> "" then parts.Push(t.genres)
    rb = m.top.findNode("rateBox")
    if t <> invalid and t.rating <> invalid and t.rating > 0
        rt = Str(Int(t.rating * 10 + 0.5) / 10).Trim()
        if Instr(1, rt, ".") = 0 then rt = rt + ".0"
        m.top.findNode("rate").text = rt.Replace(".", ",")
        rb.visible = true
    else
        rb.visible = false
    end if
    if m.root <> invalid
        n = m.root.getChildCount()
        if n = 1 then parts.Push("1 temporada") else parts.Push(n.ToStr() + " temporadas")
    end if
    m.top.findNode("meta").text = parts.Join("   ·   ")
    ' sem nota, o texto começa no início da linha
    if rb.visible then m.top.findNode("meta").translation = [Int(m.top.findNode("rate").boundingRect().width) + 34 + 30, 0] else m.top.findNode("meta").translation = [0, 0]
end sub

' Episódios sem imagem/sinopse/duração: completa a temporada com o TMDB (uma vez por temporada)
sub FillSeason(season as Object)
    if season = invalid or season.id = "" then return
    if m.filled = invalid then m.filled = {}
    if m.filled[season.id] = true then return
    need = false
    for each ep in season.getChildren(-1, 0)
        if ep.HDPosterUrl = "" or (ep.hasField("epPlot") and ep.epPlot = "") then need = true
    end for
    m.filled[season.id] = true
    if not need then return
    m.seasonFill = season
    m.seasonTask = RunTask({ cmd: "meta", kind: "tv", season: season.id, title: m.top.params.title, mac: GetDeviceMac(), key: GetDeviceKey() }, "OnSeasonMeta")
end sub

sub OnSeasonMeta(ev as Object)
    r = ev.getData()
    if not r.ok or m.seasonFill = invalid then return
    byNum = {}
    for each e in r.data.episodes
        byNum[S(e.n)] = e
    end for
    for each ep in m.seasonFill.getChildren(-1, 0)
        if ep.hasField("epNum")
            e = byNum[ep.epNum]
            if e <> invalid
                if ep.Length = 0 and e.runtime <> invalid and e.runtime > 0 then ep.Length = e.runtime * 60
                if ep.epPlot = "" then ep.epPlot = S(e.overview)
                if ep.HDPosterUrl = "" then ep.HDPosterUrl = S(e.still)
            end if
        end if
    end for
end sub
