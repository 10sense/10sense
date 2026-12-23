// What `/firewall/settings/get` of OPNsense 27.1 answers, as invented settings:
// this release has no such API. The page says that it shows samples.

/** An option field: each option's label, and the chosen one. */
const options = (labels: Record<string, string>, chosen: string) =>
  Object.fromEntries(
    Object.entries(labels).map(([key, value]) => [key, { value, selected: key === chosen ? 1 : 0 }])
  )

export const sampleSettings = () => ({
  filter: {
    settings: {
      filter: {
        scrub_enabled: '1',
        scrub_no_df: '0',
        scrub_random_id: '0',
        skip_rules_gw_down: '0',
        lb_use_sticky: '1',
        source_tracking_timeout: '30',
        pf_share_forward: '1',
        pf_disable_force_gw: '0',
        schedule_states: '0',
        disable_reply_to: '1',
        no_antilockout: '0',
        no_ipv6_rfc4890_req: '0',
        no_port0_block: '0',
        no_sshlockout: '0',
        no_virusprot: '0',
        disabled: '0',
        optimization: options(
          {
            normal: 'normal',
            'high-latency': 'high-latency',
            aggressive: 'aggressive',
            conservative: 'conservative',
          },
          'normal'
        ),
        state_policy: '0',
        adaptive_start: '',
        adaptive_end: '',
        maximum_states: '400000',
        maximum_fragments: '',
        maximum_table_entries: '1000000',
        bypass_static_routes: '0',
        syncookies: options(
          { '': 'never (default)', always: 'always', adaptive: 'adaptive' },
          'adaptive'
        ),
        syncookies_adaptive_start: '60',
        syncookies_adaptive_end: '30',
        keep_counters: '0',
      },
      nat: {
        reflection_dnat: '1',
        reflection_binat: '0',
        reflection_snat: '0',
        snat_mode: options(
          {
            automatic: 'Automatic Source NAT rule generation',
            hybrid: 'Hybrid Source NAT rule generation',
            advanced: 'Manual Source NAT rule generation',
            disabled: 'Disable Source NAT rule generation',
          },
          'automatic'
        ),
      },
      logging: {
        default_block: '1',
        default_pass: '1',
        source_nat: '0',
        bogons: '1',
        private_networks: '1',
        debug: options({ none: 'none', urgent: 'urgent', misc: 'misc', loud: 'loud' }, 'urgent'),
      },
      alias: {
        bogons_interval: options(
          { monthly: 'Monthly', weekly: 'Weekly', daily: 'Daily' },
          'monthly'
        ),
        aliases_resolve_interval: '',
        check_aliases_url_cert: '0',
      },
    },
  },
})
