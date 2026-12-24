<?php

/* A config.xml with one user per access level. Every user's API secret is "secret". */
$hash = crypt('secret', '$6$10sensetest$');
$password = password_hash('secret', PASSWORD_BCRYPT);
$users = [
    'admin' => 'page-all',
    'general' => 'page-10sense-settings,page-system-generalsetup',
    'pluginonly' => 'page-10sense-settings',
    'readonly' => 'page-all,user-config-readonly',
    'outsider' => 'page-system-generalsetup',
    'restorer' => 'page-10sense-settings,page-diagnostics-backup-restore',
    'ntp' => 'page-10sense-settings,page-services-ntpd',
    'ppp' => 'page-10sense-settings,page-interfaces-ppps',
    'changer' => 'page-system-usermanager-passwordmg',
    'grouped' => 'page-services-ids',
    'wireless' => 'page-10sense-settings,page-diagnostics-wirelessstatus',
];
$userXml = '';
$uid = 2000;
foreach ($users as $name => $priv) {
    $uid++;
    $userXml .= "<user uuid=\"00000000-0000-4000-8000-00000000{$uid}\"><uid>{$uid}</uid><name>{$name}</name>" .
        "<scope>user</scope><password>{$password}</password><priv>{$priv}</priv><apikeys>{$name}-key|{$hash}</apikeys></user>\n";
}
echo <<<XML
<?xml version="1.0"?>
<opnsense>
  <theme>opnsense</theme>
  <system>
    <hostname>fw</hostname>
    <domain>home.arpa</domain>
    <timezone>Etc/UTC</timezone>
    <language>en_US</language>
    <dnsserver>192.0.2.1</dnsserver>
    <dnsserver>192.0.2.2</dnsserver>
    <dns1gw>WAN_ONE</dns1gw>
    <dns2gw>WAN_TWO</dns2gw>
    <dnsallowoverride>1</dnsallowoverride>
    <serialspeed>115200</serialspeed>
    <primaryconsole>video</primaryconsole>
    <webgui>
      <protocol>https</protocol>
      <port>443</port>
      <ssl-certref>cert1</ssl-certref>
      <interfaces>lan</interfaces>
    </webgui>
    <ssh><enabled>enabled</enabled><port>22</port></ssh>
    <timeservers>0.opnsense.pool.ntp.org time.example.com</timeservers>
    <group><name>admins</name><gid>1999</gid></group>
    <group><name>anywhere</name><gid>2000</gid><member>2010</member><priv>page-firewall-categories</priv></group>
    <group><name>here</name><gid>2001</gid><member>2010</member><priv>page-services-monit</priv><source_networks>192.0.2.0/24,127.0.0.0/8</source_networks></group>
    <group><name>elsewhere</name><gid>2002</gid><member>2010</member><priv>page-services-captiveportal</priv><source_networks>192.0.2.0/24</source_networks></group>
    {$userXml}
  </system>
  <interfaces>
    <lan><enable>1</enable><descr>LAN</descr><if>em0</if></lan>
    <wan><enable>1</enable><descr>WAN</descr><if>em1</if></wan>
    <opt1><enable>1</enable><descr>DSL</descr><if>pppoe0</if></opt1>
    <opt2><descr>Office</descr><if>ath0_wlan1</if></opt2>
  </interfaces>
  <vlans>
    <vlan uuid="00000000-0000-4000-8000-000000000001"><if>em1</if><tag>7</tag><vlanif>vlan0.7</vlanif></vlan>
  </vlans>
  <ppps>
    <ppp/>
    <ppp>
      <ptpid>0</ptpid><type>pppoe</type><if>pppoe0</if><ports>vlan0.7</ports>
      <username>dsl-user</username><password>c2VjcmV0</password><provider>isp</provider>
      <descr>DSL uplink</descr><tcpmssfix>1</tcpmssfix>
      <localip></localip><subnet></subnet><gateway></gateway><remotenet></remotenet>
      <bandwidth></bandwidth><mtu>1492</mtu><mru></mru><mrru></mrru>
    </ppp>
    <ppp>
      <ptpid>2</ptpid><type>pptp</type><if>pptp2</if><ports>em0,wan</ports>
      <username>vpn</username><password>dnBu</password>
      <localip>10.0.0.1,10.0.1.1</localip><subnet>24,24</subnet><gateway>10.0.0.2,10.0.1.2</gateway>
      <remotenet>32,32</remotenet><bandwidth></bandwidth><mtu>,</mtu><mru>,</mru><mrru>,</mrru>
    </ppp>
    <ppp>
      <ptpid>3</ptpid><type>ppp</type><if>ppp3</if><ports>/dev/cuaU0</ports>
      <username>mobile</username><password>b2xk</password><phone>*99#</phone><apn>internet</apn><apnum>1</apnum>
      <localip></localip><gateway></gateway><bandwidth></bandwidth><mtu>1500</mtu><mru></mru><mrru></mrru>
    </ppp>
  </ppps>
  <wireless>
    <clone uuid="00000000-0000-4000-8000-000000000011"><if>ath0</if><mode>hostap</mode><cloneif>ath0_wlan1</cloneif></clone>
    <clone uuid="00000000-0000-4000-8000-000000000012"><if>ath0</if><mode>bss</mode><cloneif>ath0_wlan2</cloneif></clone>
    <clone uuid="00000000-0000-4000-8000-000000000013"><if>ath0</if><mode>bss</mode><cloneif>ath0_wlan3</cloneif></clone>
  </wireless>
  <ntpd>
    <prefer>time.example.com</prefer>
    <iburst>0.opnsense.pool.ntp.org time.example.com</iburst>
    <kod>1</kod>
    <interface>lan</interface>
    <leapsec>IyBsZWFwCg==</leapsec>
    <gps><type>U-Blox</type><nmea>3</nmea><speed>16</speed><flag1>on</flag1><initcmd>JFBVQlgsNDAsR0dBLDEsMSwxLDEsMCwwKjVB</initcmd></gps>
  </ntpd>
  <cert><refid>cert1</refid><descr>Web GUI certificate</descr></cert>
</opnsense>

XML;
