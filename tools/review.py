"""Prepare a reviewed GitHub listing locally. No external writes or automatic approvals."""
import argparse,json,re
from pathlib import Path
from catalog import fetch,gather,GROUPS
from previews import cache


def read_request(number,ticket):
    if 'pull_request' in ticket or not ticket['title'].startswith(('Todozzy listing: ', 'GitZec listing: ')) or ticket['state']!='open':
        raise ValueError('Expected an open Todozzy listing request.')
    data={}
    for line in ticket['body'].splitlines():
        k,sep,v=line.partition(': ')
        if not sep or k in data:raise ValueError('Check listing format')
        data[k]=v.strip()
    if set(data)!={'Repository','Category','Role','Issue','Support','Description','Acceptance'}: raise ValueError('Missing or unknown fields')
    match=re.fullmatch(r'https://github.com/([a-zA-Z0-9-]+/[\w.-]+)',data['Repository'],re.ASCII)
    if not match or match[1].split('/')[1] in ('.','..') or match[1].split('/')[1].endswith('.'):raise ValueError('Expected a GitHub repository')
    name=match[1]
    if not data['Description'].strip() or data['Category'] not in GROUPS or not 20<=len(data['Description'])<=750 or len(data['Acceptance'])>250:raise ValueError('Check category, description or acceptance test')
    if data['Support'] not in ['Listing','Code contribution','Testing','Documentation','Funding','Design','Review']:raise ValueError('Unknown request type')
    row=gather((name,data['Category']),allow_empty=True)
    if not row or name!=row['name']:raise ValueError('Check repository eligibility and canonical spelling')
    issue=data['Issue']
    if issue!='None':
        m=re.fullmatch(re.escape(data['Repository'])+r'/issues/([1-9][0-9]{0,7})',issue)
        if not m:raise ValueError('Linked issue must belong to this repository')
        ref=fetch(name+'/issues/'+m[1])
        if ref['state']!='open' or 'pull_request' in ref:raise ValueError('Expected an open issue')
        row['issues']=[dict(num=ref['number'],title=ref['title'],updated=ref['updated_at'],comments=ref['comments'],labels=[l['name'] for l in ref['labels']][:5])] + [i for i in row['issues'] if i['num']!=ref['number']]
    if not row['issues']:
        row['issues']=[dict(num=number,title=data['Description'],comments=ticket['comments'],updated=ticket['updated_at'],labels=[data['Support']],listing=True)]
    # A role selected in the form is never proof of ownership.
    return dict(number=number,repo=row,sourceIssue=None if issue=='None' else issue,help=data['Support'],need=data['Description'],check='' if data['Acceptance']=='None' else data['Acceptance'],maintainer=ticket['user']['id']==row['owner'])

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('number',type=int)
    parser.add_argument('--approved-revision',help='Exact GitHub updated_at value printed by the review preview')
    args=parser.parse_args()
    if args.number<1:parser.error('Invalid issue number')
    ticket=fetch(f'cianmanrun/Todozzy/issues/{args.number}')
    entry=read_request(args.number,ticket)
    print(json.dumps(entry,indent=2,ensure_ascii=True))
    print('Revision:',ticket['updated_at'])
    if not args.approved_revision:return
    if args.approved_revision!=ticket['updated_at'] or fetch(f'cianmanrun/Todozzy/issues/{args.number}')['updated_at']!=ticket['updated_at']:parser.error('Request changed. Review again.')
    cache(entry['repo']['name'])
    target=Path('data/requests.json')
    entries=json.loads(target.read_text(encoding='utf8'))
    entries=[r for r in entries if r['number']!=args.number]
    target.write_text(json.dumps([entry]+entries,indent=2,ensure_ascii=False)+'\n',encoding='utf8',newline='\n')
    print('Local record ready. Build, inspect the diff and publish through normal repository review.')
if __name__=='__main__':main()
