# Simulator effects, wear and ice: run after clicks.py (adds to pkg/EMB120ER.xml)
f='pkg/EMB120ER.xml';s=open(f,encoding='utf-8').read()
def comp(i,body,node=''):return f'\t\t<Component ID="{i}"{node}>\n{body}\t\t</Component>\n'
def use(t,**k):return f'\t\t\t<UseTemplate Name="{t}">\n'+''.join(f'\t\t\t\t<{a}>{b}</{a}>\n' for a,b in k.items())+'\t\t\t</UseTemplate>\n'
x=comp('LANDING_FX',use('ASOBO_LANDING_MD_FX'))
for i,n in((1,'L'),(2,'R')):x+=comp(f'CONTRAIL_{n}',use('ASOBO_CONTRAIL_QUAD_FX',FX_NODE=f'EXHAUST_{n}',FX_ENGINE_ID=i)+use('ASOBO_CONTRAIL_RIBBON_FX',FX_NODE=f'EXHAUST_{n}',FX_ENGINE_ID=i))
x+=comp('SDK_WEAR',use('ASOBO_GT_Anim_Code',ANIM_NAME='SDK_WEAR',ANIM_CODE='(A:REGULAR DIRT PCT, Percent)',ANIM_LENGTH=100),' Node="SDK_STATE"')
x+=comp('ICE_EDGES',use('ASOBO_GT_Visibility_Code',VISIBILITY_CODE='(A:STRUCTURAL ICE PCT, Percent) 8 &gt;'),' Node="ICE_EDGES"')
assert 'LANDING_FX' not in s and s.count('</Behaviors>')==1
open(f,'w',encoding='utf-8',newline='').write(s.replace('\t</Behaviors>',x+'\t</Behaviors>'));print('effects added')
