# (C) 2026 Evolveum
#
# Tag audit page for Jekyll
#
# Builds /tag-audit/ with keyword counts, aliases, stop list, fixes
# and pages with fewer than two tags.
# Runs only when page_tags_audit is true (dev configs).
# Typos come from _data/tag-audit.yml.
#

require 'cgi'

module Evolveum

    class TagAudit

        AUDIT_DIR = 'tag-audit'

        def initialize(site, stats, counted_pages, min_pages, version, tags_dir, aliases, stop, review_pages = [])
            @site = site
            @stats = stats
            @counted_pages = counted_pages
            @min = min_pages
            @version = version
            @dir = tags_dir
            @aliases = aliases
            @stop = stop
            @review = review_pages
            @data = site.data['tag-audit'] || {}
        end

        def page
            page = Jekyll::PageWithoutAFile.new(@site, __dir__, AUDIT_DIR, 'index.html')
            page.content = html
            page.data['layout'] = 'page'
            page.data['title'] = 'Tag Audit'
            page.data['nav-title'] = 'Audit'
            page.data['description'] = 'Keyword counts, aliases, stop list and fixes. Dev builds only.'
            page.data['visibility'] = 'auxiliary'
            page.data['aside'] = false
            page.data['render_with_liquid'] = false
            page
        end

        private

        def h(text)
            CGI.escapeHTML(text.to_s)
        end

        def n(key)
            @stats[key] ? @stats[key]['pages'].length : 0
        end

        def tag_of(key)
            return nil if @stop.include?(key)
            target = @aliases[key] || key
            @stop.include?(target) ? nil : target
        end

        def final_tags
            @final_tags ||= @stats.each_with_object({}) do |(k, s), map|
                target = tag_of(k)
                (map[target] ||= []).concat(s['pages']) if target
            end.transform_values(&:uniq)
        end

        def final_n(tag)
            final_tags[tag] ? final_tags[tag].length : 0
        end

        def public?(tag)
            final_n(tag) >= @min
        end

        def code(text, count = nil)
            out = +"<code class=\"ev-tag-audit__tag\">#{h(text)}</code>"
            out << " <span class=\"ev-tag-audit__muted\">(#{count})</span>" if count
            out
        end

        def pill(text, kind)
            "<span class=\"ev-tag-audit__pill ev-tag-audit__pill--#{kind}\">#{h(text)}</span>"
        end

        def coverage(public_tags, mapper)
            @counted_pages.count { |p| p[:keywords].any? { |k| public_tags.include?(mapper.call(k)) } }
        end

        def stem(key)
            key.gsub(/[-_\/]+/, ' ').split.map { |w| singular(w) }.join(' ')
        end

        def singular(word)
            return word[0..-4] + 'y' if word.length > 4 && word.end_with?('ies')
            return word[0..-3] if word.length > 4 && word =~ /(ss|x|ch|sh)es\z/
            return word[0..-2] if word.length > 3 && word.end_with?('s') && !word.end_with?('ss', 'us', 'is')
            word
        end

        def found_pairs
            groups = {}
            @stats.keys.each do |k|
                target = tag_of(k)
                next unless target
                (groups[stem(target)] ||= []) << target
            end
            groups.values.map(&:uniq).select { |g| g.length > 1 }.map do |g|
                keep = g.max_by { |k| [ final_n(k), -k.length ] }
                [ keep, g - [ keep ] ]
            end
        end

        def notes(key)
            list = []
            target = tag_of(key)
            list << [ 'public tag', 'good' ] if target == key && public?(key)
            list << [ "shown as #{@aliases[key]}", 'info' ] if @aliases[key] && target
            list << [ 'stop list', 'warn' ] if target.nil?
            typo = Hash(@data['typos'])[key]
            list << [ "typo: #{typo}", 'bad' ] if typo
            list << [ 'too long', 'warn' ] if key.split.length >= 4 && target == key
            list << [ 'only in other versions', 'warn' ] if n(key) == 0
            list
        end

        def section_of(url)
            parts = url.sub(TagsGenerator::REFERENCE_PREFIX, '/midpoint/reference/').split('/').reject(&:empty?)
            depth = parts[0, 2] == [ 'midpoint', 'reference' ] ? 3 : 2
            size = [ depth, parts.length - 1 ].min
            size > 0 ? "/#{parts[0, size].join('/')}/" : '/'
        end

        def page_keywords(page)
            value = page.data['keywords']
            list = value.kind_of?(Array) ? value : value.to_s.split(',')
            list.map { |k| k.to_s.strip.downcase }.reject(&:empty?).uniq
        end

        def review_html(scope)
            groups = @review.group_by { |p| Array(p.data['tag_links']).length }
            none = groups[0] || []
            one = groups[1] || []
            out = +"<h2 id=\"few-tags\">Pages with fewer than two tags</h2>\n"
            out << "<p>Counts use #{scope}. Only public tags count. Add keywords to these pages, or add aliases so their keywords become tags.</p>\n"
            [
                [ 'no-tags', 'No tags', none, "Without any keywords: #{none.count { |p| page_keywords(p).empty? }}." ],
                [ 'one-tag', 'One tag', one, nil ]
            ].each do |id, title, list, note|
                out << "<h3 id=\"#{id}\">#{h(title)} <span class=\"ev-tag-audit__muted\">(#{list.length})</span></h3>\n"
                next out << "<p>None.</p>\n" if list.empty?
                out << "<p>#{h(note)} Open a section to see its pages.</p>\n" if note
                list.group_by { |p| section_of(p.url) }.sort_by { |section, _| section }.each do |section, pages|
                    out << "<details><summary><code>#{h(section)}</code> <span class=\"ev-tag-audit__muted\">(#{pages.length})</span></summary><ul class=\"ev-tag-audit__pages\">"
                    pages.sort_by { |p| p.data['title'].to_s.downcase }.each do |p|
                        tags = Array(p.data['tag_links']).map { |t| t['name'] }
                        extra = page_keywords(p) - tags
                        info = +''
                        info << " Tag: #{tags.map { |t| code(t) }.join(' ')}." unless tags.empty?
                        info << " Keywords: #{extra.map { |k| code(k, n(k)) }.join(' ')}." unless extra.empty?
                        title = p.data['title'].to_s.strip.empty? ? h(p.url) : TagTitle.html(p)
                        out << "<li><a href=\"#{h(p.url)}\">#{title}</a>#{info}</li>"
                    end
                    out << "</ul></details>\n"
                end
            end
            out
        end

        def html
            raw_public = @stats.keys.select { |k| n(k) >= @min }
            final_public = final_tags.keys.select { |t| public?(t) }
            once = @stats.keys.count { |k| n(k) == 1 }
            raw_cov = coverage(raw_public, ->(k) { k })
            final_cov = coverage(final_public, ->(k) { tag_of(k) })
            used_aliases = @aliases.keys.count { |k| @stats.key?(k) }
            used_stop = @stop.count { |k| @stats.key?(k) }
            total = @counted_pages.length
            scope = @version ? "unversioned pages plus midPoint <code>#{h(@version)}</code>" : 'unversioned pages'

            out = +''
            out << "<p>All keywords from <code>:page-keywords:</code>, in lowercase. Counts use #{scope}. A tag is public on #{@min} or more pages. The site applies <code>_data/tag-aliases.yml</code> and <code>_data/tag-stoplist.yml</code>. This page exists only in dev builds.</p>\n"

            out << "<h2 id=\"summary\">Summary</h2>\n<dl class=\"ev-tag-audit__stats\">"
            [
                [ @stats.length, 'unique keywords', "#{final_tags.length} tags after aliases and stop list" ],
                [ final_public.length, "public tags (#{@min}+ pages)", "#{raw_public.length} without the lists" ],
                [ "#{final_cov} of #{total}", 'pages with keywords that show a tag', "#{raw_cov} without the lists" ],
                [ once, 'keywords on 1 page', "#{(once * 100.0 / [ @stats.length, 1 ].max).round}% of all keywords" ],
                [ used_aliases, 'keywords shown as another tag', "#{@aliases.length} aliases in the list" ],
                [ used_stop, 'keywords on the stop list', "#{@stop.length} entries in the list" ],
                [ @review.count { |p| Array(p.data['tag_links']).empty? }, 'pages with no tags', "#{@review.count { |p| Array(p.data['tag_links']).length == 1 }} more with one tag" ]
            ].each do |value, label, note|
                out << "<div><dt>#{h(label)}</dt><dd><strong>#{h(value)}</strong> <span>#{h(note)}</span></dd></div>"
            end
            out << "</dl>\n"

            buckets = [ [ '1 page', 1, 1 ], [ '2 pages', 2, 2 ], [ '3–4 pages', 3, 4 ], [ '5–9 pages', 5, 9 ], [ '10+ pages', 10, Float::INFINITY ] ]
            counts = buckets.map { |label, lo, hi| [ label, final_tags.keys.count { |t| final_n(t) >= lo && final_n(t) <= hi }, lo >= @min ] }
            max = [ counts.map { |c| c[1] }.max.to_i, 1 ].max
            out << "<h2 id=\"distribution\">Pages per tag</h2>\n<p>After aliases and stop list.</p>\n<table class=\"ev-tag-audit__hist\"><thead><tr><th scope=\"col\">Pages</th><th scope=\"col\">Tags</th><th scope=\"col\"><span class=\"ev-visually-hidden\">Share</span></th></tr></thead><tbody>"
            counts.each do |label, count, pub|
                out << "<tr><th scope=\"row\">#{h(label)}</th><td>#{count}</td><td><span class=\"ev-tag-audit__bar#{pub ? ' ev-tag-audit__bar--public' : ''}\" style=\"width: #{(count * 100.0 / max).round(1)}%\"></span></td></tr>"
            end
            out << "</tbody></table>\n<p class=\"ev-tag-audit__muted\">Dark bars are public tags.</p>\n"

            out << "<h2 id=\"aliases\">Aliases</h2>\n<p>From <code>_data/tag-aliases.yml</code>. Each row shows the tag and the keywords shown as it.</p>\n"
            groups = @aliases.select { |k, _| @stats.key?(k) }.group_by { |_, v| v }.sort_by { |t, _| t }
            out << "<div class=\"ev-tag-audit__scroll\"><table><thead><tr><th scope=\"col\">Tag</th><th scope=\"col\">Keywords shown as it</th><th scope=\"col\">Pages</th><th scope=\"col\">Result</th></tr></thead><tbody>"
            groups.each do |target, pairs|
                result = if @stop.include?(target) then pill('stop list', 'warn')
                         elsif public?(target) then pill('public tag', 'good')
                         else pill("under #{@min}", 'warn') end
                out << "<tr><td>#{code(target, n(target))}</td><td>#{pairs.map { |k, _| code(k, n(k)) }.join(', ')}</td><td>#{final_n(target)}</td><td>#{result}</td></tr>"
            end
            out << "</tbody></table></div>\n"

            pairs = found_pairs
            unless pairs.empty?
                out << "<h3>Not in the alias list yet</h3>\n<p>Plural and hyphen pairs found automatically. Add them to <code>_data/tag-aliases.yml</code> if they mean the same.</p>\n<ul>"
                pairs.each { |keep, fold| out << "<li>#{fold.map { |f| code(f, final_n(f)) }.join(', ')} → #{code(keep, final_n(keep))}</li>" }
                out << "</ul>\n"
            end

            stopped = @stats.keys.select { |k| tag_of(k).nil? }.sort
            unless stopped.empty?
                out << "<h2 id=\"stop-list\">Stop list <span class=\"ev-tag-audit__muted\">(#{stopped.length})</span></h2>\n<p>From <code>_data/tag-stoplist.yml</code>. These keywords never become tags. They stay in meta keywords and search.</p>\n<p class=\"ev-tag-audit__chips\">#{stopped.map { |k| code(k, n(k)) }.join(' ')}</p>\n"
            end

            out << "<h2 id=\"fixes\">Other fixes</h2>\n"
            typos = Hash(@data['typos']).select { |k, _| @stats.key?(k.to_s) }
            out << "<h3>Typos</h3>\n<p>Fix these in the source files.</p>\n<p>#{typos.map { |a, b| "#{code(a)} → #{code(b)}" }.join(', ')}</p>\n" unless typos.empty?
            [
                [ 'Too long', 'Four or more words. Shorten them or add an alias.', @stats.keys.select { |k| k.split.length >= 4 && tag_of(k) == k } ],
                [ 'Only in other versions', 'Not used on any counted page, so they never become tags.', @stats.keys.select { |k| n(k) == 0 } ]
            ].each do |title, text, list|
                next if list.empty?
                out << "<h3>#{h(title)} <span class=\"ev-tag-audit__muted\">(#{list.length})</span></h3>\n<p>#{h(text)}</p>\n<p class=\"ev-tag-audit__chips\">#{list.sort.map { |k| code(k, n(k)) }.join(' ')}</p>\n"
            end

            out << review_html(scope)

            out << "<h2 id=\"all-keywords\">All keywords</h2>\n"
            out << "<div class=\"ev-tag-audit__controls\" data-tag-audit-controls>"
            out << "<label for=\"tag-audit-search\">Find a keyword</label> <input type=\"search\" id=\"tag-audit-search\" data-tag-audit-search>"
            out << "<div role=\"group\" aria-label=\"Filter keywords\" class=\"ev-tag-audit__filters\">"
            [ [ 'all', 'All' ], [ 'public', 'Public tags' ], [ 'under', "Under #{@min}" ], [ 'alias', 'Aliased' ], [ 'stop', 'Stop list' ], [ 'issue', 'Issues' ] ].each_with_index do |(id, label), i|
                out << "<button type=\"button\" data-tag-audit-filter=\"#{id}\" aria-pressed=\"#{i == 0}\">#{h(label)}</button>"
            end
            out << "</div></div>\n<p class=\"ev-tag-audit__muted\" data-tag-audit-count aria-live=\"polite\">#{@stats.length} keywords</p>\n"
            out << "<div class=\"ev-tag-audit__scroll\"><table class=\"ev-tag-audit__all\"><thead><tr><th scope=\"col\">Keyword</th><th scope=\"col\">Pages</th><th scope=\"col\">All versions</th><th scope=\"col\">Notes</th></tr></thead><tbody>"
            @stats.keys.sort_by { |k| [ -n(k), k ] }.each do |k|
                s = @stats[k]
                target = tag_of(k)
                list = notes(k)
                groups = []
                groups << 'public' if target == k && public?(k)
                groups << 'under' if target && !public?(target)
                groups << 'alias' if @aliases[k] && target
                groups << 'stop' if target.nil?
                groups << 'issue' if list.any? { |_, kind| kind == 'bad' } || list.any? { |text, _| text == 'too long' || text == 'only in other versions' }
                pages = s['pages'].sort_by { |p| p.data['title'].to_s.downcase }
                links = pages.map { |p| "<li><a href=\"#{h(p.url)}\">#{TagTitle.html(p)}</a></li>" }.join
                cell = pages.empty? ? code(k) : "<details><summary>#{code(k)}</summary><ul>#{links}</ul></details>"
                spellings = s['spellings'].length > 1 ? "<div class=\"ev-tag-audit__muted\">Written as: #{s['spellings'].sort.map { |w| h(w) }.join(', ')}</div>" : ''
                out << "<tr data-tag=\"#{h(k)}\" data-groups=\"#{groups.join(' ')}\"><td>#{cell}#{spellings}</td><td>#{n(k)}</td><td>#{s['all']}</td><td>#{list.map { |text, kind| pill(text, kind) }.join(' ')}</td></tr>"
            end
            out << "</tbody></table></div>\n"

            out << "<h2 id=\"recommendations\">Recommendations</h2>\n<ol>"
            [
                'Review the alias list and the stop list. Both are first drafts.',
                'Fix the typos in the source files.',
                'Agree on a short tag list of 30–60 tags, each on 5 or more pages.',
                'Add keyword rules to the contributor guide: 3–6 per page, lowercase, singular nouns, no words already in the title.'
            ].each { |r| out << "<li>#{h(r)}</li>" }
            out << "</ol>\n"
            out << "<script defer src=\"/assets/js/evolveum/tag-audit.js\"></script>\n"
            out
        end

    end

end
