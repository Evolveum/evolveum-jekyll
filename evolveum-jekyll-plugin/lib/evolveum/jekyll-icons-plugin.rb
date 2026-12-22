require 'json'
require 'yaml'

module Evolveum

    module SvgIcons

        DIR = File.join(__dir__, 'icons')
        CONFIG = YAML.safe_load(File.read(File.join(DIR, 'map.yml')))
        MAP = CONFIG['map']
        FILLED = CONFIG['filled']
        ALWAYS = CONFIG['always']
        MODIFIERS = CONFIG['modifiers'].map { |m| "fa-#{m}" }

        FA_STYLES = {
            'fa' => 'solid', 'fas' => 'solid', 'fa-solid' => 'solid',
            'far' => 'regular', 'fa-regular' => 'regular',
            'fab' => 'brands', 'fa-brands' => 'brands'
        }.freeze
        FA_LOCAL = {
            'square-o' => %w[regular square],
            'check-square-o' => %w[regular square-check]
        }.freeze
        ADMONITIONS = {
            'icon-note' => 'info-circle',
            'icon-tip' => 'bulb',
            'icon-warning' => 'alert-triangle',
            'icon-caution' => 'flame',
            'icon-important' => 'alert-circle'
        }.freeze
        SIZES = {
            'fa-fw' => 'ev-icon--fw',
            'fa-xs' => 'ev-icon--xs',
            'fa-sm' => 'ev-icon--sm',
            'fa-lg' => 'ev-icon--lg',
            'fa-2x' => 'ev-icon--2x',
            'fa-3x' => 'ev-icon--3x'
        }.freeze

        ELEMENT = /<(i|span)(\s[^<>]*)?>\s*<\/\1>/
        ATTRIBUTE = /([\w:-]+)="([^"]*)"/
        BODY = /<body\b[^>]*>/
        REFERENCE = /href="#ev-icon-([a-z0-9-]+)"/
        FA_REFERENCE = /href="#fa-(solid|regular|brands)-([a-z0-9-]+)"/

        def self.icons
            @icons ||= JSON.parse(File.read(File.join(DIR, 'tabler-outline.json')))
        end

        def self.fa
            @fa ||= JSON.parse(File.read(File.join(DIR, 'fontawesome-free.json')))
        end

        def self.fa_resolve(name, style)
            return FA_LOCAL[name] if FA_LOCAL.key?(name)
            name = fa['aliases'].fetch(name, name)
            [style, 'solid', 'brands', 'regular'].uniq.each { |s| return [s, name] if fa[s].key?(name) }
            nil
        end

        def self.fa_svg(style, name, classes: [], id: nil, style_attr: nil, title: nil, data: {})
            css = ['ev-icon', 'ev-fa', "ev-fa--#{name}"] + classes
            out = +"<svg class=\"#{css.join(' ')}\" viewBox=\"0 0 #{fa[style][name][0]} 512\""
            out << " id=\"#{id}\"" if id
            out << " style=\"#{style_attr}\"" if style_attr
            data.each { |k, v| out << " #{k}=\"#{v}\"" }
            if title && !title.empty?
                out << " role=\"img\" focusable=\"false\"><title>#{title}</title>"
            else
                out << ' aria-hidden="true" focusable="false">'
            end
            out << "<use href=\"#fa-#{style}-#{name}\"></use></svg>"
        end

        def self.resolve(name)
            return nil if name.nil? || name.empty?
            return MAP[name] if MAP.key?(name)
            icons.key?(name) ? name : nil
        end

        def self.svg_body(name)
            return "#{icons['star']}#{icons['star-half'].sub('<path ', '<path fill="currentColor" ')}" if name == 'star-half'
            icons[name]
        end

        def self.escape(text)
            text.to_s.gsub('&', '&amp;').gsub('"', '&quot;').gsub('<', '&lt;').gsub('>', '&gt;')
        end

        def self.svg(icon, classes: [], filled: false, id: nil, style: nil, title: nil, data: {})
            css = ['ev-icon', "ev-icon--#{icon}"]
            css << 'ev-icon--filled' if filled
            css += classes
            out = +"<svg class=\"#{css.join(' ')}\""
            out << " id=\"#{id}\"" if id
            out << " style=\"#{style}\"" if style
            data.each { |k, v| out << " #{k}=\"#{v}\"" }
            out << ' aria-hidden="true" focusable="false">'
            out << "<title>#{title}</title>" if title && !title.empty?
            out << "<use href=\"#ev-icon-#{icon}\"></use></svg>"
        end

        def self.convert(attributes, unknown = [])
            attrs = attributes.to_s.scan(ATTRIBUTE).to_h
            classes = attrs.fetch('class', '').split
            data = attrs.select { |k, _| k.start_with?('data-') }
            admonition = classes.find { |c| ADMONITIONS.key?(c) }
            if admonition
                extra = classes.reject { |c| FA_STYLES.key?(c) || ADMONITIONS.key?(c) }
                return svg(ADMONITIONS[admonition], classes: extra, id: attrs['id'], style: attrs['style'], title: attrs['title'], data: data)
            end

            style = classes.map { |c| FA_STYLES[c] }.compact.first
            return nil unless style

            names = classes.select { |c| c.start_with?('fa-') && !FA_STYLES.key?(c) && !MODIFIERS.include?(c) }
            hit = names.map { |n| fa_resolve(n.delete_prefix('fa-'), style) }.compact.first
            unless hit
                unknown.concat(names)
                return nil
            end

            extra = classes.reject { |c| FA_STYLES.key?(c) || c.start_with?('fa-') }
            extra += classes.map { |c| SIZES[c] }.compact
            fa_svg(hit[0], hit[1], classes: extra, id: attrs['id'], style_attr: attrs['style'], title: attrs['title'], data: data)
        end

        def self.sprite(names, fa_refs = [])
            symbols = names.uniq.sort.select { |n| svg_body(n) }.map { |n| "<symbol id=\"ev-icon-#{n}\" viewBox=\"0 0 24 24\">#{svg_body(n)}</symbol>" }
            symbols += fa_refs.uniq.sort.map do |style, name|
                width, path = fa[style][name]
                "<symbol id=\"fa-#{style}-#{name}\" viewBox=\"0 0 #{width} 512\"><path d=\"#{path}\"/></symbol>"
            end
            "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"ev-icons\" aria-hidden=\"true\" focusable=\"false\" style=\"position:absolute;width:0;height:0;overflow:hidden\">#{symbols.join}</svg>"
        end

        def self.process(html, convert_markup: true, source: nil, warn: nil)
            unknown = []
            result = convert_markup ? html.gsub(ELEMENT) { |match| convert(Regexp.last_match(2), unknown) || match } : html
            report(unknown, source, warn) unless unknown.empty?
            used = result.scan(REFERENCE).flatten
            fa_used = result.scan(FA_REFERENCE).select { |style, name| fa[style]&.key?(name) }
            return result if (used.empty? && fa_used.empty?) || !result.match?(BODY) || result.include?('id="ev-icons"')
            result.sub(BODY) { |body| "#{body}#{sprite(used + ALWAYS, fa_used)}" }
        end

        def self.report(unknown, source, warn)
            message = "Unknown Font Awesome icon #{unknown.uniq.join(', ')}#{source ? " in #{source}" : ''}"
            if warn
                warn.call(message)
            elsif defined?(Jekyll)
                Jekyll.logger.warn('Icons:', message)
            end
        end

        def self.html?(doc)
            doc.output_ext == '.html' && doc.output
        end

        def self.enabled?(doc)
            doc.site.config['icons'] == 'svg'
        end

    end

    if defined?(Liquid::Tag)

        class IconTag < Liquid::Tag

            OPTION = /(\w+)="([^"]*)"/

            def initialize(tag_name, markup, tokens)
                super
                @name = markup.strip[/\A"?([a-z0-9-]+)"?/, 1]
                @options = markup.scan(OPTION).to_h
            end

            def render(context)
                icon = Evolveum::SvgIcons.resolve(@name)
                unless icon
                    Jekyll.logger.warn('Icons:', "Unknown icon \"#{@name}\" in #{context.registers[:page] && context.registers[:page]['path']}") if defined?(Jekyll)
                    return ''
                end
                classes = @options.fetch('class', '').split
                Evolveum::SvgIcons.svg(icon, classes: classes, filled: @options['filled'] == 'true', id: @options['id'], style: @options['style'], title: @options['title'])
            end

        end

    end

end

if defined?(Liquid::Template)
    Liquid::Template.register_tag('icon', Evolveum::IconTag)
end

if defined?(Jekyll::Hooks)
    Jekyll::Hooks.register [:pages, :documents], :post_render, priority: :low do |doc|
        if Evolveum::SvgIcons.html?(doc)
            doc.output = Evolveum::SvgIcons.process(doc.output, convert_markup: Evolveum::SvgIcons.enabled?(doc), source: doc.respond_to?(:relative_path) ? doc.relative_path : doc.path)
        end
    end
end
