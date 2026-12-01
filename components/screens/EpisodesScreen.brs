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
    m.top.findNode("hints").hints = [{ k: "lr", t: "Temporadas / episódios" }, { k: "ok", t: "Assistir" }, { k: "star", t: favText }, { k: "back", t: "Voltar" }]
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
    if m.top.active then SetArea(m.area)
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
    meta = []
    if d.year <> "" then meta.Push(d.year)
    if d.genre <> "" then meta.Push(d.genre)
    root = ev.getRoSGNode().content
    meta.Push(root.getChildCount().ToStr() + " temporada(s)")
    m.top.findNode("meta").text = meta.Join("   ·   ")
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
    root.getChild(0).shortDescriptionLine1 = "sel"
    m.seasons.content = root
    m.episodes.content = root.getChild(0)
    SetArea(m.area)
end sub

sub OnSeasonFocused()
    if m.seasons.content = invalid then return
    season = m.seasons.content.getChild(m.seasons.itemFocused)
    if season = invalid then return
    for each x in m.seasons.content.getChildren(-1, 0)
        x.shortDescriptionLine1 = ""
    end for
    season.shortDescriptionLine1 = "sel"
    m.episodes.content = season
end sub

sub OnEpisodeSelected()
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
