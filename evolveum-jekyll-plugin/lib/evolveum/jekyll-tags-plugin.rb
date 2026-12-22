# (C) 2026 Evolveum
#
# Tags Plugin for Jekyll
#
# Turns :page-keywords: into tags.
# A keyword becomes a tag when enough pages use it.
# Generates /tags/ and one page per tag.
# With page_tags_audit: true it also generates /tag-audit/.
#
# _data/tag-aliases.yml maps a keyword to the tag to show.
# _data/tag-stoplist.yml lists keywords that never become tags.
#

require 'cgi'
require 'evolveum/jekyll-tag-audit'

module Evolveum

    module TagTitle
        def self.html(page)
            title = page.data['title'].to_s
            page.name.to_s.end_with?('.adoc') ? title : CGI.escapeHTML(title)
        end
    end

    class TagsGenerator < Generator
        priority :low

        TAGS_DIR = 'tags'
        REFERENCE_PREFIX = %r!\A/midpoint/reference/([^/]+)/!
        SKIP_VISIBILITY = [ 'hidden', 'system' ]

        def generate(site)
            @site = site
            mode = site.config['page_tags'].to_s
            return if mode.empty? || mode == 'none'
            min_pages = (site.config['page_tags_min'] || 3).to_i

            version = counted_version
            @aliases = load_aliases
            @stop = load_stoplist
            tags = {}
            stats = {}
            counted_pages = []
            site.pages.each do |page|
                next unless page.output_ext == '.html'
                list = keywords(page)
                next if list.empty?
                counted = counted?(page, version)
                counted_pages << { page: page, keywords: list.map(&:downcase).uniq } if counted
                list.uniq { |k| k.downcase }.each do |keyword|
                    key = keyword.downcase
                    stat = stats[key] ||= { 'pages' => [], 'all' => 0, 'spellings' => [] }
                    stat['all'] += 1
                    stat['spellings'] |= [ keyword ]
                    stat['pages'] << page if counted
                end
                next unless counted
                tag_keys(list).each { |key| (tags[key] ||= { 'pages' => [] })['pages'] << page }
            end

            tags.select! { |_, tag| tag['pages'].length >= min_pages }
            used = {}
            tags.each do |key, tag|
                tag['name'] = key
                base = Jekyll::Utils.slugify(key)
                base = 'tag' if base.empty?
                used[base] = (used[base] || 0) + 1
                slug = used[base] == 1 ? base : "#{base}-#{used[base]}"
                tag['slug'] = slug
                tag['url'] = "/#{TAGS_DIR}/#{slug}/"
            end

            site.pages.each do |page|
                links = tag_keys(keywords(page)).map { |k| tags[k] }.compact
                page.data['tag_links'] = links.map { |tag| { 'name' => tag['name'], 'url' => tag['url'] } } unless links.empty?
            end

            audit = site.config['page_tags_audit'] == true
            skip = Array(site.config['page_tags_audit_skip']).map(&:to_s)
            review = audit ? site.pages.select { |p| in_scope?(p, version) && !p.data['redirect'] && !p.url.start_with?(*skip) && Array(p.data['tag_links']).length < 2 } : []
            sorted = tags.values.sort_by { |tag| tag['name'].downcase }
            sorted.each { |tag| site.pages << tag_page(tag) }
            site.pages << index_page(sorted, audit)
            site.pages << TagAudit.new(site, stats, counted_pages, min_pages, version, TAGS_DIR, @aliases, @stop, review).page if audit
        end

        private

        def load_aliases
            data = @site.data['tag-aliases']
            return {} unless data.kind_of?(Hash)
            data.each_with_object({}) { |(k, v), map| map[k.to_s.strip.downcase] = v.to_s.strip.downcase unless v.to_s.strip.empty? }
        end

        def load_stoplist
            Array(@site.data['tag-stoplist']).map { |k| k.to_s.strip.downcase }.reject(&:empty?).uniq
        end

        def tag_keys(list)
            list.map(&:downcase).map { |k| @stop.include?(k) ? nil : (@aliases[k] || k) }.compact.reject { |k| @stop.include?(k) }.uniq
        end

        def keywords(page)
            value = page.data['keywords']
            list = value.kind_of?(Array) ? value : value.to_s.split(',')
            list.map { |k| k.to_s.strip }.reject(&:empty?)
        end

        def counted?(page, version)
            !keywords(page).empty? && in_scope?(page, version)
        end

        def in_scope?(page, version)
            return false unless page.output_ext == '.html'
            return false if SKIP_VISIBILITY.include?(page.data['visibility'].to_s)
            match = page.url.match(REFERENCE_PREFIX)
            match.nil? || match[1] == version
        end

        def counted_version
            present = @site.pages.map { |p| p.url[REFERENCE_PREFIX, 1] }.compact.uniq
            default = Array(@site.data['midpoint-versions']).find { |v| v.kind_of?(Hash) && v['defaultBranch'] == true }
            preferred = default && default['docsBranch'].to_s.sub('docs/', '')
            return preferred if preferred && present.include?(preferred)
            present.include?('master') ? 'master' : nil
        end

        def tag_page(tag)
            page = Jekyll::PageWithoutAFile.new(@site, __dir__, "#{TAGS_DIR}/#{tag['slug']}", 'index.html')
            items = tag['pages'].sort_by { |p| p.data['title'].to_s.downcase }.map do |p|
                description = p.data['description'].to_s.strip
                item = +"<li><a href=\"#{CGI.escapeHTML(p.url)}\">#{TagTitle.html(p)}</a>"
                item << "<p>#{CGI.escapeHTML(description)}</p>" unless description.empty?
                item << '</li>'
            end
            page.content = "<p>Pages tagged “#{CGI.escapeHTML(tag['name'])}”.</p>\n<ul class=\"ev-tag-list\">#{items.join}</ul>\n<p><a href=\"/#{TAGS_DIR}/\">All tags</a></p>\n"
            page.data['layout'] = 'page'
            page.data['title'] = "Tag: #{tag['name']}"
            page.data['nav-title'] = tag['name']
            page.data['description'] = "Pages tagged #{tag['name']}."
            page.data['visibility'] = 'auxiliary'
            page.data['aside'] = false
            page.data['render_with_liquid'] = false
            page
        end

        def index_page(tags, audit)
            page = Jekyll::PageWithoutAFile.new(@site, __dir__, TAGS_DIR, 'index.html')
            items = tags.map do |tag|
                count = tag['pages'].length
                "<li><a href=\"#{tag['url']}\">#{CGI.escapeHTML(tag['name'])}</a> <span class=\"ev-tag-index__count\">#{count} #{count == 1 ? 'page' : 'pages'}</span></li>"
            end
            intro = "<p>#{tags.length} tags in alphabetical order.</p>\n"
            intro << "<p><a href=\"/#{TagAudit::AUDIT_DIR}/\">Tag audit</a> (dev builds only)</p>\n" if audit
            page.content = "#{intro}<ul class=\"ev-tag-index\">#{items.join}</ul>\n"
            page.data['layout'] = 'page'
            page.data['title'] = 'Tags'
            page.data['description'] = 'All tags used in the documentation.'
            page.data['visibility'] = 'auxiliary'
            page.data['aside'] = false
            page.data['render_with_liquid'] = false
            page
        end

    end

end
