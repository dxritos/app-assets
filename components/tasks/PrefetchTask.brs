sub init()
    m.top.functionName = "ExecPrefetch"
end sub

sub ExecPrefetch()
    m.c = m.top.creds
    m.kind = m.top.kind
    m.SEP = Chr(1)
    if LoadAllCache() = invalid
        list = FetchXtream("")
        if list <> invalid then SaveAllCache(list)
    end if
    m.top.done = true
end sub
