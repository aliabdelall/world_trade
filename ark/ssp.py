"""Living subspecies named in a Mammal Diversity Database entry; '(fossil' and '(recently extinct' ones are left out."""
import re
def living(s,dead=False):
    p=list(re.finditer(r'(?:^|; )_[A-Z][a-z]*\.\s*[a-z]+\.\s*([a-z-]+)_',s or '')); o={}
    for i,m in enumerate(p):
        t=s[m.end():p[i+1].start() if i+1<len(p) else len(s)]; gone=bool(re.search(r'\((?:[^()]*[;,] )?(?:fossil|recently extinct|extinct)',t)); o[m[1]]=o.get(m[1],True) and gone
    return sorted(k for k,v in o.items() if v==dead)
