"""Baut den Apple-Kurzbefehl „little us“. Enthält keinen persönlichen Schlüssel, der wird beim Hinzufügen abgefragt."""
import plistlib, re, sys, uuid
env = dict(l.strip().split('=', 1) for l in open('.env.production') if re.match(r'\w+=', l))
URL, KEY = env['VITE_SUPABASE_URL'] + '/rest/v1/rpc/ingest_health', env['VITE_SUPABASE_ANON_KEY']
uid = lambda n: str(uuid.uuid5(uuid.NAMESPACE_URL, 'little-us/' + n)).upper()
out = lambda n, name: {'Type': 'ActionOutput', 'OutputUUID': uid(n), 'OutputName': name}
item = {'Type': 'Variable', 'VariableName': 'Repeat Item'}
att = lambda v: {'Value': v, 'WFSerializationType': 'WFTextTokenAttachment'}
def text(*parts):
    s, a = '', {}
    for p in parts:
        if isinstance(p, dict): a['{%d, 1}' % len(s)] = p; s += '\ufffc'
        else: s += p
    return {'Value': {'string': s, **({'attachmentsByRange': a} if a else {})}, 'WFSerializationType': 'WFTextTokenString'}
fields = lambda d: {'Value': {'WFDictionaryFieldValueItems': [{'WFItemType': 0, 'WFKey': text(k), 'WFValue': v} for k, v in d.items()]}, 'WFSerializationType': 'WFDictionaryFieldValue'}
A = []
act = lambda i, **p: A.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.' + i, 'WFWorkflowActionParameters': p})
def send(k, label, line):
    act('filter.health.quantity', UUID=uid(k + 'find'), WFHKSampleFilteringGroupBy='Day', WFHKSampleFilteringFillMissing=False, WFContentItemFilter={'WFSerializationType': 'WFContentPredicateTableTemplate', 'Value': {'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False, 'WFActionParameterFilterTemplates': [
        {'Bounded': True, 'Operator': 4, 'Property': 'Type', 'Removable': False, 'Values': {'Enumeration': {'Value': label, 'WFSerializationType': 'WFStringSubstitutableState'}}},
        {'Bounded': True, 'Operator': 1001, 'Property': 'Start Date', 'Removable': False, 'Values': {'Number': '7', 'Unit': 16}}]}})
    g = uid(k + 'gruppe'); act('repeat.each', GroupingIdentifier=g, WFControlFlowMode=0, WFInput=att(out(k + 'find', 'Health Samples')))
    act('properties.health.quantity', UUID=uid(k + 'datum'), WFContentItemPropertyName='Start Date', WFInput=att(item))
    act('format.date', UUID=uid(k + 'tag'), WFDateFormatStyle='Custom', WFDateFormat='Custom', WFDateFormatString='yyyy-MM-dd', WFDate=text(out(k + 'datum', 'Start Date')))
    act('properties.health.quantity', UUID=uid(k + 'wert'), WFContentItemPropertyName='Value', WFInput=att(item))
    act('gettext', UUID=uid(k + 'zeile'), WFTextActionText=text(*line(out(k + 'tag', 'Formatted Date'), out(k + 'wert', 'Value'))))
    act('repeat.each', UUID=uid(k + 'liste'), GroupingIdentifier=g, WFControlFlowMode=2)
    act('downloadurl', UUID=uid(k + 'antwort'), WFURL=URL, WFHTTPMethod='POST', ShowHeaders=True, WFHTTPHeaders=fields({'apikey': text(KEY)}), WFHTTPBodyType='JSON', WFJSONValues=fields({'p_key': text(out('schluessel', 'Text')), 'p_text': text(out(k + 'liste', 'Repeat Results'))}))
act('comment', WFCommentActionText='little us.\nSendet Schritte und Radkilometer der letzten sieben Tage. Mehrfaches Ausführen zählt nichts doppelt. Der Text darunter ist dein persönlicher Schlüssel, bitte nicht weitergeben.')
act('gettext', UUID=uid('schluessel'), WFTextActionText='')
send('schritte', 'Steps', lambda d, v: ('S|', d, '|', v, '|'))
act('getvalueforkey', UUID=uid('meldung'), WFDictionaryKey='meldung', WFInput=att(out('schritteantwort', 'Contents of URL')))
act('notification', WFNotificationActionTitle='little us.', WFNotificationActionBody=text(out('meldung', 'Dictionary Value')), WFNotificationActionSound=False)
send('rad', 'Cycling Distance', lambda d, v: ('R|', d, '|', v, ' km'))
W = {'WFWorkflowActions': A, 'WFWorkflowClientVersion': '2700.0.4', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900', 'WFWorkflowHasShortcutInputVariables': False, 'WFWorkflowIcon': {'WFWorkflowIconGlyphNumber': 59771, 'WFWorkflowIconStartColor': 431817727}, 'WFWorkflowInputContentItemClasses': [], 'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowTypes': [],
     'WFWorkflowImportQuestions': [{'ActionIndex': 1, 'Category': 'Parameter', 'DefaultValue': '', 'ParameterKey': 'WFTextActionText', 'Text': 'Füge hier deinen Schlüssel aus little us. ein (Profil > Apple Health verbinden > Schlüssel erzeugen).'}]}
plistlib.dump(W, open(sys.argv[1], 'wb'), fmt=plistlib.FMT_BINARY)
ids = {a['WFWorkflowActionParameters'].get('UUID') for a in A}; refs = set(re.findall(r"'OutputUUID': '([^']+)'", str(A))); print(len(A), 'Aktionen, offene Verweise:', refs - ids)
