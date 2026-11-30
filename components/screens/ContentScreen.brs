' Lista de categorias (esquerda) + grade de canais/filmes/séries (direita).
sub init()
    m.cats = m.top.findNode("cats")
    m.grid = m.top.findNode("grid")
    m.status = m.top.findNode("status")
    m.catTitle = m.top.findNode("catTitle")
    m.count = m.top.findNode("count")
    m.debounce = m.top.findNode("debounce")
    m.area = "cats"
    m.loadedCat = -1
    m.seq = 0
    m.cats.observeField("itemFocused", "OnCatFocused")
    m.grid.observeField("itemSelected", "OnItemSelected")
    m.debounce.observeField("fire", "OnDebounce")
    m.spinner = m.top.findNode("spinner")
    m.spinner.poster.uri = "pkg:/images/spinner.png"
end sub

sub OnParams()
    m.kind = m.top.params.kind
    titles = { live: "TV AO VIVO", vod: "FILMES", series: "SÉRIES", m3u: "MINHA LISTA" }
    m.top.findNode("section").text = titles[m.kind]
    hint = "◀ ▶ navegar     OK assistir     VOLTAR sair"
    if m.kind = "m3u" then hint = hint + "     ✱ trocar lista"
    if m.kind = "series" then hint = "◀ ▶ navegar     OK ver episódios     VOLTAR sair"
    m.top.findNode("hint").text = hint

    if m.kind = "vod" or m.kind = "series"
        m.grid.numColumns = 6
        m.grid.numRows = 2
        m.grid.itemSize = [190, 340]
        m.grid.itemSpacing = [20, 30]
    else
        m.grid.numColumns = 4
        m.grid.numRows = 3
        m.grid.itemSize = [280, 230]
        m.grid.itemSpacing = [24, 30]
    end if

    if m.kind = "m3u"
        name = S(m.top.params.name)
        if name <> "" then m.top.findNode("section").text = UCase(name)
        m.catTitle.text = "Carregando lista"
        SetStatus("Baixando lista...", true)
        m.m3u = CreateObject("roSGNode", "M3UTask")
        m.m3u.url = m.top.params.url
        m.m3u.observeField("phase", "OnM3UPhase")
        m.m3u.observeField("progress", "OnM3UProgress")
        m.m3u.observeField("error", "OnM3UError")
        m.m3u.observeField("groups", "OnM3UGroups")
        m.m3u.observeField("response", "OnM3UResponse")
        m.m3u.control = "RUN"
    else
        SetStatus("Carregando categorias...", true)
        m.catTask = RunTask({ cmd: "categories", kind: m.kind }, "OnCats")
    end if
end sub

sub OnM3UPhase()
    if m.m3u.phase = "parse" then SetStatus("Organizando canais...", true)
end sub

sub OnM3UProgress()
    SetStatus("Organizando canais...  " + FormatCount(m.m3u.progress) + " itens", true)
end sub

sub OnM3UError()
    m.catTitle.text = "Erro"
    SetStatus(m.m3u.error + Chr(10) + "Aperte VOLTAR para escolher outra lista.", false)
end sub

sub OnM3UGroups()
    total = 0
    for each g in m.m3u.groups.getChildren(-1, 0)
        total = total + g.description.ToInt()
    end for
    m.top.findNode("section").text = m.top.findNode("section").text + "  ·  " + FormatCount(total) + " itens"
    SetCats(m.m3u.groups)
end sub

sub OnM3UResponse(ev as Object)
    if ev.getData().seq <> m.seq then return
    SetGrid(m.m3u.content)
end sub

sub OnClosed()
    if m.m3u <> invalid
        m.m3u.quit = true
        m.m3u.control = "stop"
        m.m3u = invalid
    end if
end sub

function FormatCount(n as Integer) as String
    digits = n.ToStr()
    out = ""
    while Len(digits) > 3
        out = "." + Right(digits, 3) + out
        digits = Left(digits, Len(digits) - 3)
    end while
    return digits + out
end function

sub OnActive()
    if not m.top.active then return
    if m.area = "grid" then m.grid.setFocus(true) else m.cats.setFocus(true)
end sub

sub OnCats(ev as Object)
    res = ev.getData()
    if res.ok then SetCats(ev.getRoSGNode().content) else SetStatus(res.error)
end sub

sub SetCats(root as Object)
    if root = invalid or root.getChildCount() = 0
        SetStatus("Nenhuma categoria encontrada.")
        return
    end if
    m.cats.content = root
    LoadCategory(0)
end sub

sub OnCatFocused()
    m.pendingCat = m.cats.itemFocused
    m.debounce.control = "stop"
    m.debounce.control = "start"
end sub

sub OnDebounce()
    LoadCategory(m.pendingCat)
end sub

sub LoadCategory(i as Integer)
    if i = m.loadedCat or m.cats.content = invalid then return
    cat = m.cats.content.getChild(i)
    if cat = invalid then return
    m.loadedCat = i
    m.catTitle.text = cat.title
    m.grid.content = CreateObject("roSGNode", "ContentNode")
    m.count.text = ""
    SetStatus("Carregando...", true)
    m.seq = m.seq + 1
    if m.kind = "m3u"
        m.m3u.request = { index: i, seq: m.seq }
    else
        m.itemTask = RunTask({ cmd: "streams", kind: m.kind, categoryId: cat.id, seq: m.seq }, "OnItems")
    end if
end sub

sub OnItems(ev as Object)
    res = ev.getData()
    if res.seq <> m.seq then return
    if res.ok then SetGrid(ev.getRoSGNode().content) else SetStatus(res.error)
end sub

sub SetGrid(node as Object)
    m.grid.content = node
    n = node.getChildCount()
    m.count.text = n.ToStr() + " itens"
    if n = 0
        SetStatus("Nenhum item nesta categoria.", false)
    else
        m.status.visible = false
        m.spinner.visible = false
        m.spinner.control = "stop"
    end if
end sub

sub SetStatus(t as String, loading = false as Boolean)
    m.status.text = t
    m.status.visible = true
    m.spinner.visible = loading
    if loading then m.spinner.control = "start" else m.spinner.control = "stop"
end sub

sub OnItemSelected()
    list = m.grid.content
    idx = m.grid.itemSelected
    item = list.getChild(idx)
    if item = invalid then return
    if m.kind = "series"
        Navigate({ action: "push", screen: "EpisodesScreen", params: { seriesId: item.id, title: item.title, poster: item.HDPosterUrl } })
    else
        Navigate({ action: "push", screen: "PlayerScreen", params: { list: list, index: idx } })
    end if
end sub

sub ShowOptions()
    d = CreateObject("roSGNode", "StandardMessageDialog")
    d.title = "Opções"
    d.message = ["Voltar para a tela de listas?"]
    d.buttons = ["Trocar lista", "Cancelar"]
    d.observeField("buttonSelected", "OnOptionsButton")
    m.dialog = d
    m.top.getScene().dialog = d
end sub

sub OnOptionsButton()
    sel = m.dialog.buttonSelected
    m.dialog.close = true
    if sel = 0 then Navigate({ action: "root" })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "right" and m.cats.hasFocus() and m.grid.content <> invalid and m.grid.content.getChildCount() > 0
        m.area = "grid"
        m.grid.setFocus(true)
        return true
    else if key = "left" and m.grid.hasFocus()
        m.area = "cats"
        m.cats.setFocus(true)
        return true
    else if key = "options"
        ShowOptions()
        return true
    end if
    return false
end function
