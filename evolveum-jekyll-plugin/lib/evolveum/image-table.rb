require 'asciidoctor'
require 'asciidoctor/extensions'

module Evolveum

  class ImageTableTreeprocessor < Asciidoctor::Extensions::Treeprocessor
    def process(document)
      document.find_by(context: :table).each do |table|
        images = table_images(table)
        next unless images

        parent = table.parent
        images.each { |image| image.parent = parent }
        siblings = parent.blocks
        siblings[siblings.index(table), 1] = images
      end
      nil
    end

    def table_images(table)
      return nil unless table.attr('frame') == 'none'

      images = []
      (table.rows.head + table.rows.body + table.rows.foot).flatten.each do |cell|
        if cell.style == :asciidoc
          blocks = cell.inner_document.blocks
          next if blocks.empty?
          return nil unless blocks.length == 1 && blocks[0].context == :image

          images << blocks[0]
        else
          return nil unless cell.text.to_s.strip.empty?
        end
      end
      images.empty? ? nil : images
    end
  end

end
