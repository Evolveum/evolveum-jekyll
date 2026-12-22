require 'uri'

module Evolveum
    module ImageSize
        MAX_HEIGHT = '32rem'
        BLOCK_IMAGE = /(<div\b[^>]*\sclass="imageblock[^"]*"[^>]*>\s*<div class="content">\s*(?:<a\b[^>]*>\s*)?|<p>\s*<span class="image[^"]*">\s*(?:<a\b[^>]*>\s*)?)(<img\b[^>]*>)(?=\s*(?:<\/a>\s*)?(?:<\/div>|<\/span>\s*<\/p>))/m
        INLINE_IMAGE = /(<span class="image[^"]*">\s*(?:<a\b[^>]*>\s*)?)(<img\b[^>]*>)/m
        NUMBER = /\A\s*(\d+(?:\.\d+)?)(?:px)?\s*\z/

        def self.read(path)
            key = [path, File.mtime(path).to_i]
            @sizes ||= {}
            return @sizes[key] if @sizes.key?(key)
            @sizes[key] = read_file(path)
        rescue StandardError
            nil
        end

        def self.read_file(path)
            return svg(File.read(path, 4096, mode: 'rb')) if File.extname(path).downcase == '.svg'
            File.open(path, 'rb') do |f|
                head = f.read(32) || ''
                if head.start_with?("\x89PNG".b)
                    head[16, 8].unpack('NN')
                elsif head.start_with?('GIF8')
                    head[6, 4].unpack('vv')
                elsif head.start_with?("\xFF\xD8".b)
                    f.seek(2)
                    jpeg(f)
                elsif head.start_with?('RIFF') && head[8, 4] == 'WEBP'
                    webp(head)
                end
            end
        rescue StandardError
            nil
        end

        def self.svg(head)
            tag = head.force_encoding('UTF-8').scrub[/<svg\b[^>]*/m] or return nil
            w = tag[/\swidth=["']([^"']*)["']/, 1].to_s[NUMBER, 1]
            h = tag[/\sheight=["']([^"']*)["']/, 1].to_s[NUMBER, 1]
            if !(w && h)
                box = tag[/\sviewBox=["']([^"']*)["']/, 1].to_s.split(/[\s,]+/)
                return nil unless box.size == 4
                w, h = box[2], box[3]
            end
            w, h = w.to_f.round, h.to_f.round
            w > 0 && h > 0 ? [w, h] : nil
        end

        def self.jpeg(f)
            loop do
                byte = f.read(1) or return nil
                next unless byte == "\xFF".b
                marker = f.read(1) or return nil
                marker = marker.ord
                next if marker == 0xFF || marker == 0x01 || (0xD0..0xD7).include?(marker)
                length = (f.read(2) or return nil).unpack1('n')
                if (0xC0..0xCF).include?(marker) && ![0xC4, 0xC8, 0xCC].include?(marker)
                    h, w = f.read(5).unpack('xnn')
                    return [w, h]
                end
                f.seek(length - 2, IO::SEEK_CUR)
            end
        end

        def self.webp(head)
            case head[12, 4]
            when 'VP8 '
                w, h = head[26, 4].unpack('vv')
                [w & 0x3FFF, h & 0x3FFF]
            when 'VP8L'
                bits = head[21, 4].unpack1('V')
                [(bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1]
            when 'VP8X'
                w = head[24, 3].b + "\x00".b
                h = head[27, 3].b + "\x00".b
                [w.unpack1('V') + 1, h.unpack1('V') + 1]
            end
        end

        def self.attr(tag, name)
            tag[/\s#{name}="([^"]*)"/, 1]
        end

        def self.size_tag(tag, natural)
            return tag if attr(tag, 'height') || attr(tag, 'style')
            nw, nh = natural
            w = attr(tag, 'width')
            if w =~ /\A\d+\z/
                w = w.to_i
                h = (w * nh.to_f / nw).round
                css = "#{w}px"
            else
                css = w =~ /\A\d+(?:\.\d+)?%\z/ ? w : "#{nw}px"
                w, h = nw, nh
            end
            tag = tag.sub(/\s+width="[^"]*"/, '')
            style = "width:min(#{css}, calc(#{MAX_HEIGHT} * #{w} / #{h}));max-width:100%;height:auto"
            add(tag, %( width="#{w}" height="#{h}" style="#{style}"))
        end

        def self.size_only(tag, natural)
            return tag if attr(tag, 'height') || attr(tag, 'style')
            nw, nh = natural
            w = attr(tag, 'width')
            return add(tag, %( width="#{nw}" height="#{nh}")) unless w
            return tag unless w =~ /\A\d+\z/
            add(tag, %( height="#{(w.to_i * nh.to_f / nw).round}"))
        end

        def self.add(tag, attrs)
            tag.sub(/\s*\/?>\z/) { "#{attrs}#{$&.include?('/') ? ' />' : '>'}" }
        end

        def self.natural(tag, page_url, files)
            src = attr(tag, 'src')
            path = src && resolve(src, page_url, files)
            size = path && read(path)
            size if size && size[0].to_i > 0 && size[1].to_i > 0
        end

        def self.process(html, page_url, files)
            html = html.gsub(BLOCK_IMAGE) do
                prefix, tag = $1, $2
                size = natural(tag, page_url, files)
                size ? prefix + size_tag(tag, size) : prefix + tag
            end
            html.gsub(INLINE_IMAGE) do
                prefix, tag = $1, $2
                size = natural(tag, page_url, files)
                size ? prefix + size_only(tag, size) : prefix + tag
            end
        end

        def self.resolve(src, page_url, files)
            return nil if src =~ /\A(?:[a-z][a-z0-9+.-]*:|\/\/)/i
            url = URI.join("http://local#{page_url}", src.split(/[?#]/).first).path
            files[URI.decode_www_form_component(url)] || files[url]
        rescue URI::Error, ArgumentError
            nil
        end

        def self.files(site)
            @files = nil unless @files_site.equal?(site) && @files_count == site.static_files.size
            @files_site = site
            @files_count = site.static_files.size
            @files ||= site.static_files.each_with_object({}) { |f, h| h[f.url] = f.path }
        end
    end
end

if defined?(Jekyll::Hooks)
    Jekyll::Hooks.register [:pages, :documents], :post_render do |doc|
        next unless doc.output_ext == '.html' && doc.output&.match?(/class="image/)
        doc.output = Evolveum::ImageSize.process(doc.output, doc.url, Evolveum::ImageSize.files(doc.site))
    end
end
