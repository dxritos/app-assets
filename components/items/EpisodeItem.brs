sub init()
    m.global.observeField("focusArea", "Paint")
end sub

sub OnContent()
    c = m.top.itemContent
    if c = invalid then return
    c.observeField("epState", "OnContent")
    c.observeField("HDPosterUrl", "OnContent")
    c.observeField("epPlot", "OnContent")
    num = ""
    nm = c.title
    if c.hasField("epNum")
        num = c.epNum
        nm = c.epName
    end if
    if num <> "" then m.top.findNode("title").text = num + ". " + nm else m.top.findNode("title").text = nm
    m.top.findNode("thumb").uri = c.HDPosterUrl
    dur = ""
    if c.Length > 0 then dur = Int((c.Length + 30) / 60).ToStr() + " min"
    m.top.findNode("dur").text = dur
    plot = ""
    if c.hasField("epPlot") then plot = c.epPlot
    m.top.findNode("plot").text = plot
    st = ""
    pct = 0.0
    leftTxt = ""
    if c.hasField("epState")
        st = c.epState
        pct = c.epPct
        leftTxt = c.epLeft
    end if
    seen = (st = "w")
    m.top.findNode("seenShade").visible = seen
    m.top.findNode("seenLbl").visible = seen
    started = (st = "p" and pct > 0)
    m.top.findNode("trk").visible = started
    b = m.top.findNode("bar")
    b.visible = started
    if started then b.width = Int(264 * pct)
    lf = m.top.findNode("left")
    lf.text = leftTxt
    ' sem sinopse: o "Restam" sobe para perto do título
    if plot = "" then lf.translation = [306, 70] else lf.translation = [306, 130]
    if seen then m.top.findNode("title").color = "0x9AA1B2FF" else m.top.findNode("title").color = "0xFFFFFFFF"
    Paint()
end sub

sub Paint()
    focused = m.top.focusPercent > 0.5 and m.global.focusArea = "episodes"
    m.top.findNode("ring").visible = focused
    seen = m.top.findNode("seenLbl").visible
    m.top.findNode("play").visible = focused and not seen
end sub
