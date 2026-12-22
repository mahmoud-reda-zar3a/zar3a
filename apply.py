import re,sys,os
DATA='public/data.js'
def main():
    paths=sys.argv[1:]
    s=open(DATA,encoding='utf-8').read()
    for p in paths:
        block=open(p,encoding='utf-8').read().strip()
        if block.endswith(','): block=block[:-1]
        m=re.search(r"\{name:'([^']+)'",block)
        if not m: raise SystemExit('no name in '+p)
        name=m.group(1)
        i=s.find("{name:'"+name+"'")
        if i<0:
            # append before end of CROPS
            j=s.find("\n];")
            prev=s[:j].rstrip()
            if not prev.endswith(','):
                prev=prev+','
            s=prev+"\n "+block+","+s[j:]
            print('appended',name)
        else:
            j=s.find("\n {name:'",i+5)
            if j<0:
                j=s.find("\n];",i)
            s=s[:i]+block+","+s[j:]
            print('replaced',name)
    open(DATA,'w',encoding='utf-8').write(s)
main()
